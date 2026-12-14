import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required").optional(),
  DATABASE_URL_UNPOOLED: z.string().min(1).optional(),
  DIRECT_URL: z.string().min(1).optional(),
  BETTER_AUTH_SECRET: z.string().min(16, "BETTER_AUTH_SECRET must be at least 16 characters").optional(),
  BETTER_AUTH_URL: z.string().url().optional(),
  BETTER_AUTH_TRUSTED_ORIGINS: z.string().optional(),
  AUTH_SECRET: z.string().min(16, "AUTH_SECRET must be at least 16 characters").optional(),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  AI_PROVIDER: z.enum(["gemini"]).default("gemini"),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default("gemini-3.5-flash-lite"),
  AI_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(3000).max(120000).default(25000),
  AI_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
  AI_DAILY_RUN_LIMIT: z.coerce.number().int().min(1).max(1000).default(50),
  MAX_ACTIVE_RUNS_PER_USER: z.coerce.number().int().min(1).max(20).default(3),
  WORKER_URL: z.string().url().default("http://localhost:4001"),
  WORKER_SHARED_SECRET: z.string().optional(),
  STORAGE_DRIVER: z.enum(["local", "vercel-blob", "s3"]).default("local"),
  LOCAL_STORAGE_DIR: z.string().default("./storage/artifacts"),
  PRIVATE_BLOB_STORE_ID: z.string().optional(),
  BLOB_STORE_ID: z.string().optional(),
  BLOB_READ_WRITE_TOKEN: z.string().optional(),
  BLOB_ACCESS: z.enum(["private", "public"]).default("private"),
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().default("auto"),
  S3_ENDPOINT: z.string().url().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  ALLOW_LOCALHOST_TARGETS: z
    .enum(["true", "false"])
    .default("true")
    .transform((val) => val === "true"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

export function getEnv(): ServerEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export function resetEnvCache(): void {
  cachedEnv = null;
}

export function requireEnv<K extends keyof ServerEnv>(key: K): NonNullable<ServerEnv[K]> {
  const value = getEnv()[key];
  if (value === undefined || value === null || value === "") {
    throw new Error(`Missing required environment variable: ${String(key)}`);
  }
  return value as NonNullable<ServerEnv[K]>;
}

export function validateProductionReadiness(env: ServerEnv = getEnv()): {
  ready: boolean;
  warnings: string[];
} {
  const warnings: string[] = [];

  if (!env.DATABASE_URL) warnings.push("DATABASE_URL is not configured.");
  if (!env.BETTER_AUTH_SECRET) warnings.push("BETTER_AUTH_SECRET is not configured.");
  if (!env.WORKER_SHARED_SECRET || env.WORKER_SHARED_SECRET.length < 16) {
    warnings.push("WORKER_SHARED_SECRET must be at least 16 characters.");
  }
  if (env.NODE_ENV === "production" && env.ALLOW_LOCALHOST_TARGETS) {
    warnings.push("ALLOW_LOCALHOST_TARGETS should be false in production.");
  }
  if (
    env.STORAGE_DRIVER === "vercel-blob" &&
    !env.PRIVATE_BLOB_STORE_ID &&
    !env.BLOB_STORE_ID &&
    !env.BLOB_READ_WRITE_TOKEN
  ) {
    warnings.push(
      "PRIVATE_BLOB_STORE_ID (or BLOB_STORE_ID with Vercel OIDC) or BLOB_READ_WRITE_TOKEN is required when STORAGE_DRIVER=vercel-blob."
    );
  }
  if (
    env.STORAGE_DRIVER === "vercel-blob" &&
    !env.PRIVATE_BLOB_STORE_ID &&
    env.BLOB_ACCESS === "public"
  ) {
    warnings.push(
      "BLOB_ACCESS is set to 'public'. For confidential screenshots, connect a private Vercel Blob store and use BLOB_ACCESS=private."
    );
  }
  if (
    env.STORAGE_DRIVER === "s3" &&
    (!env.S3_BUCKET || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY)
  ) {
    warnings.push("S3_BUCKET, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY are required for S3 storage.");
  }

  return {
    ready: warnings.length === 0,
    warnings,
  };
}
