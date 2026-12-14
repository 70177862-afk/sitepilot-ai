import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { getTrustedOrigins, isOriginTrusted } from "../src/lib/auth-origins";
import { resetEnvCache, validateProductionReadiness } from "../src/lib/env";
import { getStorageProvider, S3StorageProvider } from "../src/lib/storage";
import {
  isLocalOrPrivateHostname,
  isPrivateOrReservedIp,
  validateTargetUrl,
} from "../src/lib/url-guard";

describe("SSRF & URL validation hardening", () => {
  it("detects private/reserved IPv4, IPv6, and IPv4-mapped IPv6 addresses", () => {
    assert.equal(isPrivateOrReservedIp("127.0.0.1"), true);
    assert.equal(isPrivateOrReservedIp("10.0.0.5"), true);
    assert.equal(isPrivateOrReservedIp("172.16.0.1"), true);
    assert.equal(isPrivateOrReservedIp("192.168.1.10"), true);
    assert.equal(isPrivateOrReservedIp("169.254.169.254"), true);
    assert.equal(isPrivateOrReservedIp("100.64.0.1"), true);
    assert.equal(isPrivateOrReservedIp("::1"), true);
    assert.equal(isPrivateOrReservedIp("fe80::1"), true);
    assert.equal(isPrivateOrReservedIp("::ffff:127.0.0.1"), true);
    assert.equal(isPrivateOrReservedIp("93.184.216.34"), false);
  });

  it("blocks internal hostnames and URLs with embedded credentials", () => {
    assert.equal(isLocalOrPrivateHostname("metadata.google.internal"), true);
    assert.equal(isLocalOrPrivateHostname("service.internal"), true);

    const prevAllow = process.env.ALLOW_LOCALHOST_TARGETS;
    process.env.ALLOW_LOCALHOST_TARGETS = "false";
    resetEnvCache();
    try {
      assert.equal(validateTargetUrl("https://user:pass@example.com", ).valid, false);
      assert.equal(validateTargetUrl("http://127.0.0.1:3000").valid, false);
      assert.equal(validateTargetUrl("http://[::ffff:127.0.0.1]/").valid, false);
      assert.equal(validateTargetUrl("https://example.com").valid, true);
    } finally {
      if (prevAllow === undefined) delete process.env.ALLOW_LOCALHOST_TARGETS;
      else process.env.ALLOW_LOCALHOST_TARGETS = prevAllow;
      resetEnvCache();
    }
  });
});

describe("Production environment readiness", () => {
  it("flags insecure or missing production settings", () => {
    const result = validateProductionReadiness({
      NODE_ENV: "production",
      DATABASE_URL: undefined,
      DATABASE_URL_UNPOOLED: undefined,
      DIRECT_URL: undefined,
      BETTER_AUTH_SECRET: undefined,
      BETTER_AUTH_URL: undefined,
      BETTER_AUTH_TRUSTED_ORIGINS: undefined,
      AUTH_SECRET: undefined,
      NEXT_PUBLIC_APP_URL: "https://sitepilot.example.com",
      AI_PROVIDER: "gemini",
      GEMINI_API_KEY: undefined,
      GEMINI_MODEL: "gemini-2.5-flash",
      AI_REQUEST_TIMEOUT_MS: 25000,
      AI_MAX_RETRIES: 2,
      AI_DAILY_RUN_LIMIT: 50,
      MAX_ACTIVE_RUNS_PER_USER: 3,
      WORKER_URL: "https://worker.example.com",
      WORKER_SHARED_SECRET: "short",
      STORAGE_DRIVER: "vercel-blob",
      LOCAL_STORAGE_DIR: "./storage/artifacts",
      PRIVATE_BLOB_STORE_ID: undefined,
      BLOB_STORE_ID: undefined,
      BLOB_READ_WRITE_TOKEN: undefined,
      BLOB_ACCESS: "private",
      S3_BUCKET: undefined,
      S3_REGION: "auto",
      S3_ENDPOINT: undefined,
      S3_ACCESS_KEY_ID: undefined,
      S3_SECRET_ACCESS_KEY: undefined,
      ALLOW_LOCALHOST_TARGETS: true,
    });

    assert.equal(result.ready, false);
    assert.ok(result.warnings.length >= 4);
  });
});

describe("Storage providers (Local & S3 SigV4)", () => {
  it("prevents path traversal in LocalStorageProvider", async () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "sitepilot-storage-"));
    const prevDriver = process.env.STORAGE_DRIVER;
    const prevDir = process.env.LOCAL_STORAGE_DIR;
    process.env.STORAGE_DRIVER = "local";
    process.env.LOCAL_STORAGE_DIR = tmpDir;
    resetEnvCache();

    try {
      const storage = getStorageProvider();
      await assert.rejects(() => storage.saveArtifact("../escape.png", Buffer.from("x")));
      const saved = await storage.saveArtifact("runs/test/step-1.png", Buffer.from("png-data"));
      assert.equal(saved, "runs/test/step-1.png");
      const read = await storage.readArtifact("runs/test/step-1.png");
      assert.equal(read.toString("utf8"), "png-data");
    } finally {
      if (prevDriver === undefined) delete process.env.STORAGE_DRIVER;
      else process.env.STORAGE_DRIVER = prevDriver;
      if (prevDir === undefined) delete process.env.LOCAL_STORAGE_DIR;
      else process.env.LOCAL_STORAGE_DIR = prevDir;
      resetEnvCache();
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("signs S3/R2 requests with AWS4-HMAC-SHA256", () => {
    const s3 = new S3StorageProvider({
      bucket: "sitepilot-artifacts",
      region: "auto",
      endpoint: "https://account.r2.cloudflarestorage.com",
      accessKeyId: "AKIAEXAMPLE",
      secretAccessKey: "secret-example-key",
    });

    const signed = s3.buildSignedHeaders({
      method: "PUT",
      key: "runs/abc/step-1.png",
      payload: Buffer.from("png"),
      contentType: "image/png",
      now: new Date("2026-12-12T12:00:00.000Z"),
    });

    assert.equal(
      signed.url,
      "https://account.r2.cloudflarestorage.com/sitepilot-artifacts/runs/abc/step-1.png"
    );
    assert.ok(signed.headers.Authorization.startsWith("AWS4-HMAC-SHA256 Credential=AKIAEXAMPLE/20261212/auto/s3/aws4_request"));
    assert.equal(signed.headers["x-amz-date"], "20261212T120000Z");
  });

  it("supports Vercel Blob OIDC configuration via BLOB_STORE_ID without BLOB_READ_WRITE_TOKEN", async () => {
    const prevDriver = process.env.STORAGE_DRIVER;
    const prevStoreId = process.env.BLOB_STORE_ID;
    const prevToken = process.env.BLOB_READ_WRITE_TOKEN;

    process.env.STORAGE_DRIVER = "vercel-blob";
    process.env.BLOB_STORE_ID = "store_sitepilot_123";
    delete process.env.BLOB_READ_WRITE_TOKEN;
    resetEnvCache();

    try {
      const readiness = validateProductionReadiness({
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://user:pass@db.example.com/sitepilot",
        DATABASE_URL_UNPOOLED: undefined,
        DIRECT_URL: undefined,
        BETTER_AUTH_SECRET: "a-very-strong-better-auth-secret-value",
        BETTER_AUTH_URL: "https://sitepilot.example.com",
        BETTER_AUTH_TRUSTED_ORIGINS: undefined,
        AUTH_SECRET: undefined,
        NEXT_PUBLIC_APP_URL: "https://sitepilot.example.com",
        AI_PROVIDER: "gemini",
        GEMINI_API_KEY: "test-key",
        GEMINI_MODEL: "gemini-2.5-flash",
        AI_REQUEST_TIMEOUT_MS: 25000,
        AI_MAX_RETRIES: 2,
        AI_DAILY_RUN_LIMIT: 50,
        MAX_ACTIVE_RUNS_PER_USER: 3,
        WORKER_URL: "https://worker.example.com",
        WORKER_SHARED_SECRET: "a-very-strong-worker-shared-secret",
        STORAGE_DRIVER: "vercel-blob",
        LOCAL_STORAGE_DIR: "./storage/artifacts",
        PRIVATE_BLOB_STORE_ID: undefined,
        BLOB_STORE_ID: "store_sitepilot_123",
        BLOB_READ_WRITE_TOKEN: undefined,
        BLOB_ACCESS: "private",
        S3_BUCKET: undefined,
        S3_REGION: "auto",
        S3_ENDPOINT: undefined,
        S3_ACCESS_KEY_ID: undefined,
        S3_SECRET_ACCESS_KEY: undefined,
        ALLOW_LOCALHOST_TARGETS: false,
      });
      assert.equal(readiness.ready, true);
      assert.deepEqual(readiness.warnings, []);

      const storage = getStorageProvider();
      assert.equal(storage.driver, "vercel-blob");
      assert.equal((storage as { access?: string }).access, "private");

      const publicWarning = validateProductionReadiness({
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://user:pass@db.example.com/sitepilot",
        DATABASE_URL_UNPOOLED: undefined,
        DIRECT_URL: undefined,
        BETTER_AUTH_SECRET: "a-very-strong-better-auth-secret-value",
        BETTER_AUTH_URL: "https://sitepilot.example.com",
        BETTER_AUTH_TRUSTED_ORIGINS: undefined,
        AUTH_SECRET: undefined,
        NEXT_PUBLIC_APP_URL: "https://sitepilot.example.com",
        AI_PROVIDER: "gemini",
        GEMINI_API_KEY: "test-key",
        GEMINI_MODEL: "gemini-2.5-flash",
        AI_REQUEST_TIMEOUT_MS: 25000,
        AI_MAX_RETRIES: 2,
        AI_DAILY_RUN_LIMIT: 50,
        MAX_ACTIVE_RUNS_PER_USER: 3,
        WORKER_URL: "https://worker.example.com",
        WORKER_SHARED_SECRET: "a-very-strong-worker-shared-secret",
        STORAGE_DRIVER: "vercel-blob",
        LOCAL_STORAGE_DIR: "./storage/artifacts",
        PRIVATE_BLOB_STORE_ID: undefined,
        BLOB_STORE_ID: "store_sitepilot_123",
        BLOB_READ_WRITE_TOKEN: undefined,
        BLOB_ACCESS: "public",
        S3_BUCKET: undefined,
        S3_REGION: "auto",
        S3_ENDPOINT: undefined,
        S3_ACCESS_KEY_ID: undefined,
        S3_SECRET_ACCESS_KEY: undefined,
        ALLOW_LOCALHOST_TARGETS: false,
      });
      assert.equal(publicWarning.ready, false);
      assert.ok(publicWarning.warnings.some((w) => w.includes("BLOB_ACCESS is set to 'public'")));

      // PRIVATE_BLOB_STORE_ID takes precedence with access="private" and requires no token
      process.env.PRIVATE_BLOB_STORE_ID = "store_9fNcjyrvh45c7Yjb";
      process.env.BLOB_STORE_ID = "store_old_public_123";
      process.env.BLOB_ACCESS = "public";
      resetEnvCache();
      const privateStorage = getStorageProvider() as {
        driver: string;
        storeId?: string;
        access?: string;
      };
      assert.equal(privateStorage.driver, "vercel-blob");
      assert.equal(privateStorage.storeId, "store_9fNcjyrvh45c7Yjb");
      assert.equal(privateStorage.access, "private");
      await assert.rejects(
        () =>
          (privateStorage as unknown as { saveArtifact: (p: string, b: Buffer) => Promise<string> }).saveArtifact(
            "../invalid.png",
            Buffer.from("x")
          ),
        /Invalid artifact path/
      );
      delete process.env.PRIVATE_BLOB_STORE_ID;
      delete process.env.BLOB_ACCESS;

      delete process.env.BLOB_STORE_ID;
      resetEnvCache();
      assert.throws(() => getStorageProvider(), /PRIVATE_BLOB_STORE_ID.*BLOB_STORE_ID.*BLOB_READ_WRITE_TOKEN/);
    } finally {
      if (prevDriver === undefined) delete process.env.STORAGE_DRIVER;
      else process.env.STORAGE_DRIVER = prevDriver;
      if (prevStoreId === undefined) delete process.env.BLOB_STORE_ID;
      else process.env.BLOB_STORE_ID = prevStoreId;
      if (prevToken === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
      else process.env.BLOB_READ_WRITE_TOKEN = prevToken;
      resetEnvCache();
    }
  });
});

describe("Better Auth trustedOrigins security", () => {
  it("trusts canonical production domain and exact Vercel deployment/branch URLs without wildcards", () => {
    const prodEnv: NodeJS.ProcessEnv = {
      NODE_ENV: "production",
      BETTER_AUTH_URL: "https://sitepilot-ai-beta.vercel.app",
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
      VERCEL_URL: "sitepilot-xawyangq5-students-fc40.vercel.app",
      VERCEL_PROJECT_PRODUCTION_URL: "sitepilot-ai-beta.vercel.app",
      VERCEL_BRANCH_URL: "sitepilot-ai-git-main-students-fc40.vercel.app",
    };

    const origins = getTrustedOrigins(prodEnv);
    assert.ok(origins.includes("https://sitepilot-ai-beta.vercel.app"));
    assert.ok(origins.includes("https://sitepilot-xawyangq5-students-fc40.vercel.app"));
    assert.ok(origins.includes("https://sitepilot-ai-git-main-students-fc40.vercel.app"));
    assert.equal(origins.some((o) => o.includes("*")), false);

    // Allowed origins
    assert.equal(isOriginTrusted("https://sitepilot-ai-beta.vercel.app", prodEnv), true);
    assert.equal(
      isOriginTrusted("https://sitepilot-xawyangq5-students-fc40.vercel.app", prodEnv),
      true
    );

    // Rejected origins
    assert.equal(isOriginTrusted("https://evil.example.com", prodEnv), false);
    assert.equal(isOriginTrusted("https://unrelated-app.vercel.app", prodEnv), false);
    assert.equal(isOriginTrusted("http://sitepilot-ai-beta.vercel.app", prodEnv), false);
    assert.equal(isOriginTrusted("http://localhost:3000", prodEnv), false);
    assert.equal(isOriginTrusted("https://*.vercel.app", prodEnv), false);
  });

  it("preserves localhost authentication in development and supports explicit BETTER_AUTH_TRUSTED_ORIGINS", () => {
    const devEnv: NodeJS.ProcessEnv = {
      NODE_ENV: "development",
      BETTER_AUTH_URL: "http://localhost:3000",
      BETTER_AUTH_TRUSTED_ORIGINS: "https://custom.sitepilot.dev, https://*.wildcard-rejected.com",
    };

    assert.equal(isOriginTrusted("http://localhost:3000", devEnv), true);
    assert.equal(isOriginTrusted("http://127.0.0.1:3000", devEnv), true);
    assert.equal(isOriginTrusted("https://custom.sitepilot.dev", devEnv), true);
    assert.equal(isOriginTrusted("https://sub.wildcard-rejected.com", devEnv), false);
  });

  it("reproduces and resolves deployment-specific Vercel URL even when VERCEL_URL is absent or differs", () => {
    const prodEnvWithoutVercelUrl: NodeJS.ProcessEnv = {
      NODE_ENV: "production",
      BETTER_AUTH_URL: "https://sitepilot-ai-beta.vercel.app",
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    };

    // Static check (no request) reproduces the old Invalid origin failure when VERCEL_URL is absent
    assert.equal(
      isOriginTrusted(
        "https://sitepilot-xawyangq5-students-fc40.vercel.app",
        prodEnvWithoutVercelUrl
      ),
      false
    );

    // Dynamic request-time check resolves the exact SitePilot deployment origin safely
    const deployRequest = new Request(
      "https://sitepilot-xawyangq5-students-fc40.vercel.app/api/auth/sign-up/email",
      {
        method: "POST",
        headers: {
          origin: "https://sitepilot-xawyangq5-students-fc40.vercel.app",
          "x-forwarded-host": "sitepilot-xawyangq5-students-fc40.vercel.app",
          "x-forwarded-proto": "https",
        },
      }
    );

    assert.equal(
      isOriginTrusted(
        "https://sitepilot-xawyangq5-students-fc40.vercel.app",
        prodEnvWithoutVercelUrl,
        deployRequest
      ),
      true
    );
    assert.equal(
      isOriginTrusted(
        "https://sitepilot-ai-beta.vercel.app",
        prodEnvWithoutVercelUrl,
        deployRequest
      ),
      true
    );

    // Spoofed/unrelated Vercel or external hosts must still be rejected
    const spoofedRequest = new Request("https://unrelated-app.vercel.app/api/auth/sign-up/email", {
      method: "POST",
      headers: {
        origin: "https://unrelated-app.vercel.app",
        "x-forwarded-host": "unrelated-app.vercel.app",
        "x-forwarded-proto": "https",
      },
    });
    assert.equal(
      isOriginTrusted("https://unrelated-app.vercel.app", prodEnvWithoutVercelUrl, spoofedRequest),
      false
    );
    assert.equal(
      isOriginTrusted(
        "https://other-project-students-fc40.vercel.app",
        prodEnvWithoutVercelUrl,
        spoofedRequest
      ),
      false
    );
    assert.equal(
      isOriginTrusted(
        "http://sitepilot-xawyangq5-students-fc40.vercel.app",
        prodEnvWithoutVercelUrl,
        deployRequest
      ),
      false
    );
  });
});
