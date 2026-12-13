import { z } from "zod";

const workerEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  WORKER_PORT: z.coerce.number().int().min(1).max(65535).default(4001),
  WORKER_SHARED_SECRET: z.string().min(8).default("dev-worker-secret"),
  WEB_APP_CALLBACK_URL: z.string().url().default("http://localhost:3000"),
  MAX_CONCURRENT_RUNS: z.coerce.number().int().min(1).max(10).default(2),
  MAX_QUEUED_RUNS: z.coerce.number().int().min(1).max(100).default(25),
  RUN_TIMEOUT_MS: z.coerce.number().int().min(5000).max(360000).default(240000),
  NAVIGATION_TIMEOUT_MS: z.coerce.number().int().min(2000).max(60000).default(20000),
  ACTION_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(8000),
  LINK_CHECK_TIMEOUT_MS: z.coerce.number().int().min(1000).max(20000).default(6000),
  ALLOW_LOCALHOST_TARGETS: z
    .enum(["true", "false"])
    .default("true")
    .transform((val) => val === "true"),
});

export type WorkerEnv = z.infer<typeof workerEnvSchema>;

export function getWorkerEnv(source: NodeJS.ProcessEnv = process.env): WorkerEnv {
  const parsed = workerEnvSchema.safeParse(source);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid worker environment configuration: ${formatted}`);
  }

  if (
    parsed.data.NODE_ENV === "production" &&
    (parsed.data.WORKER_SHARED_SECRET === "dev-worker-secret" ||
      parsed.data.WORKER_SHARED_SECRET.length < 16)
  ) {
    throw new Error(
      "In production, WORKER_SHARED_SECRET must be explicitly set to a strong secret (>= 16 chars)."
    );
  }

  return parsed.data;
}
