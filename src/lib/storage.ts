import { createHash, createHmac } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { get as getBlob, put as putBlob } from "@vercel/blob";
import { getEnv, requireEnv } from "./env";

export interface StorageProvider {
  readonly driver: string;
  saveArtifact(relativePath: string, data: Buffer): Promise<string>;
  readArtifact(relativePath: string): Promise<Buffer>;
}

function normalizeRelativeKey(relativePath: string): string {
  const normalized = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.includes("..")) {
    throw new Error("Invalid artifact path.");
  }
  return normalized;
}

class LocalStorageProvider implements StorageProvider {
  public readonly driver = "local";
  private readonly baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = path.resolve(baseDir);
  }

  private resolveSafePath(relativePath: string): string {
    const normalized = normalizeRelativeKey(relativePath);
    const resolved = path.resolve(this.baseDir, normalized);
    if (!resolved.startsWith(this.baseDir + path.sep) && resolved !== this.baseDir) {
      throw new Error("Invalid artifact path outside storage root.");
    }
    return resolved;
  }

  public async saveArtifact(relativePath: string, data: Buffer): Promise<string> {
    const key = normalizeRelativeKey(relativePath);
    const fullPath = this.resolveSafePath(key);
    await mkdir(path.dirname(fullPath), { recursive: true });
    await writeFile(fullPath, data);
    return key;
  }

  public async readArtifact(relativePath: string): Promise<Buffer> {
    const fullPath = this.resolveSafePath(relativePath);
    return readFile(fullPath);
  }
}

export class VercelBlobStorageProvider implements StorageProvider {
  public readonly driver = "vercel-blob";
  public readonly access: "private" | "public";
  public readonly storeId?: string;
  private readonly token?: string;

  constructor(options?: { token?: string; storeId?: string; access?: "private" | "public" }) {
    this.token = options?.token;
    this.storeId = options?.storeId;
    this.access = options?.access ?? "private";
  }

  public async saveArtifact(relativePath: string, data: Buffer): Promise<string> {
    const key = normalizeRelativeKey(relativePath);
    try {
      await putBlob(key, data, {
        access: this.access,
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: key.endsWith(".png") ? "image/png" : "application/octet-stream",
        ...(this.storeId ? { storeId: this.storeId } : {}),
        ...(this.token ? { token: this.token } : {}),
      });
      console.info(
        `[storage:blob] Uploaded artifact key=${key} bytes=${data.length} access=${this.access} storeId=${this.storeId ?? "env"} auth=${this.token ? "token" : "oidc"}`
      );
      return key;
    } catch (err) {
      console.error(
        `[storage:blob] Upload failed key=${key} bytes=${data.length} access=${this.access} storeId=${this.storeId ?? "env"} auth=${this.token ? "token" : "oidc"}:`,
        err instanceof Error ? err.message : String(err)
      );
      throw err;
    }
  }

  public async readArtifact(relativePath: string): Promise<Buffer> {
    const key = normalizeRelativeKey(relativePath);
    try {
      const result = await getBlob(key, {
        access: this.access,
        ...(this.storeId ? { storeId: this.storeId } : {}),
        ...(this.token ? { token: this.token } : {}),
      });
      if (!result || result.statusCode !== 200 || !result.stream) {
        throw new Error(
          `Artifact not found in Vercel Blob: ${key} (status=${result?.statusCode ?? "null"})`
        );
      }
      const arrayBuf = await new Response(result.stream).arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      console.info(
        `[storage:blob] Read artifact key=${key} bytes=${buffer.length} access=${this.access} storeId=${this.storeId ?? "env"}`
      );
      return buffer;
    } catch (err) {
      console.error(
        `[storage:blob] Read failed key=${key} access=${this.access} storeId=${this.storeId ?? "env"}:`,
        err instanceof Error ? err.message : String(err)
      );
      throw err;
    }
  }
}

function sha256Hex(data: Buffer | string): string {
  return createHash("sha256").update(data).digest("hex");
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data).digest();
}

export class S3StorageProvider implements StorageProvider {
  public readonly driver = "s3";
  private readonly bucket: string;
  private readonly region: string;
  private readonly endpoint: string;
  private readonly accessKeyId: string;
  private readonly secretAccessKey: string;

  constructor(config: {
    bucket: string;
    region: string;
    endpoint?: string;
    accessKeyId: string;
    secretAccessKey: string;
  }) {
    this.bucket = config.bucket;
    this.region = config.region || "auto";
    this.endpoint = (
      config.endpoint ?? `https://s3.${this.region}.amazonaws.com`
    ).replace(/\/$/, "");
    this.accessKeyId = config.accessKeyId;
    this.secretAccessKey = config.secretAccessKey;
  }

  public buildSignedHeaders(params: {
    method: "GET" | "PUT";
    key: string;
    payload: Buffer | string;
    contentType?: string;
    now?: Date;
  }): { url: string; headers: Record<string, string> } {
    const now = params.now ?? new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
    const dateStamp = amzDate.slice(0, 8);
    const encodedKey = params.key
      .split("/")
      .map((seg) => encodeURIComponent(seg))
      .join("/");
    const targetUrl = new URL(`${this.endpoint}/${this.bucket}/${encodedKey}`);
    const payloadHash = sha256Hex(params.payload);

    const headersToSign: Record<string, string> = {
      host: targetUrl.host,
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
    };
    if (params.contentType) {
      headersToSign["content-type"] = params.contentType;
    }

    const sortedKeys = Object.keys(headersToSign).sort();
    const canonicalHeaders = sortedKeys.map((k) => `${k}:${headersToSign[k]}\n`).join("");
    const signedHeaders = sortedKeys.join(";");

    const canonicalRequest = [
      params.method,
      targetUrl.pathname,
      "",
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join("\n");

    const credentialScope = `${dateStamp}/${this.region}/s3/aws4_request`;
    const stringToSign = [
      "AWS4-HMAC-SHA256",
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join("\n");

    const kDate = hmacSha256(`AWS4${this.secretAccessKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, this.region);
    const kService = hmacSha256(kRegion, "s3");
    const kSigning = hmacSha256(kService, "aws4_request");
    const signature = createHmac("sha256", kSigning).update(stringToSign).digest("hex");

    return {
      url: targetUrl.toString(),
      headers: {
        ...headersToSign,
        Authorization: `AWS4-HMAC-SHA256 Credential=${this.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
      },
    };
  }

  public async saveArtifact(relativePath: string, data: Buffer): Promise<string> {
    const key = normalizeRelativeKey(relativePath);
    const { url, headers } = this.buildSignedHeaders({
      method: "PUT",
      key,
      payload: data,
      contentType: key.endsWith(".png") ? "image/png" : "application/octet-stream",
    });

    const response = await fetch(url, {
      method: "PUT",
      headers,
      body: new Uint8Array(data),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      const bodyText = await response.text().catch(() => "");
      throw new Error(`S3 upload failed (${response.status}): ${bodyText || response.statusText}`);
    }

    return key;
  }

  public async readArtifact(relativePath: string): Promise<Buffer> {
    const key = normalizeRelativeKey(relativePath);
    const { url, headers } = this.buildSignedHeaders({
      method: "GET",
      key,
      payload: "",
    });

    const response = await fetch(url, {
      method: "GET",
      headers,
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      throw new Error(`Artifact not found in S3 (${response.status}): ${key}`);
    }

    return Buffer.from(await response.arrayBuffer());
  }
}

export function getStorageProvider(): StorageProvider {
  const env = getEnv();

  switch (env.STORAGE_DRIVER) {
    case "local":
      return new LocalStorageProvider(env.LOCAL_STORAGE_DIR);
    case "vercel-blob": {
      if (env.PRIVATE_BLOB_STORE_ID) {
        return new VercelBlobStorageProvider({
          token: env.BLOB_READ_WRITE_TOKEN,
          storeId: env.PRIVATE_BLOB_STORE_ID,
          access: "private",
        });
      }
      if (!env.BLOB_STORE_ID && !env.BLOB_READ_WRITE_TOKEN) {
        throw new Error(
          "Vercel Blob storage requires PRIVATE_BLOB_STORE_ID, BLOB_STORE_ID (for Vercel OIDC), or BLOB_READ_WRITE_TOKEN."
        );
      }
      return new VercelBlobStorageProvider({
        token: env.BLOB_READ_WRITE_TOKEN,
        storeId: env.BLOB_STORE_ID,
        access: env.BLOB_ACCESS,
      });
    }
    case "s3":
      return new S3StorageProvider({
        bucket: requireEnv("S3_BUCKET"),
        region: env.S3_REGION,
        endpoint: env.S3_ENDPOINT,
        accessKeyId: requireEnv("S3_ACCESS_KEY_ID"),
        secretAccessKey: requireEnv("S3_SECRET_ACCESS_KEY"),
      });
    default: {
      const exhaustiveCheck: never = env.STORAGE_DRIVER;
      throw new Error(`Unsupported STORAGE_DRIVER: ${String(exhaustiveCheck)}`);
    }
  }
}
