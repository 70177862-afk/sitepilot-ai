import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { workerJobRequestSchema } from "./contracts.js";
import { getWorkerEnv, type WorkerEnv } from "./env.js";
import { JobManager, QueueFullError } from "./job-manager.js";
import { logWorker } from "./logger.js";
import { validateTargetUrl, verifySharedSecret } from "./security.js";

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

async function readJsonBody(req: IncomingMessage, maxBytes = 1024 * 256): Promise<unknown> {
  const chunks: Buffer[] = [];
  let total = 0;

  for await (const chunk of req) {
    const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
    total += buf.length;
    if (total > maxBytes) {
      throw new Error("Request body exceeds maximum size.");
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

export function createWorkerApp(customEnv?: WorkerEnv) {
  const env = customEnv ?? getWorkerEnv();
  const jobManager = new JobManager(env);

  const server = createServer(async (req, res) => {
    const method = req.method ?? "GET";
    const parsedUrl = new URL(req.url ?? "/", "http://localhost");
    const pathname = parsedUrl.pathname;

    if (method === "GET" && pathname === "/health") {
      const stats = jobManager.getStats();
      return sendJson(res, 200, {
        status: "ok",
        service: "sitepilot-ai-playwright-worker",
        activeRuns: stats.activeRuns,
        queuedRuns: stats.queuedRuns,
        maxConcurrentRuns: stats.maxConcurrentRuns,
        timestamp: new Date().toISOString(),
      });
    }

    // All job endpoints require shared secret authentication
    const secretHeader = req.headers["x-worker-secret"];
    if (!verifySharedSecret(secretHeader, env.WORKER_SHARED_SECRET)) {
      return sendJson(res, 401, { error: "Unauthorized worker request." });
    }

    if (method === "POST" && pathname === "/jobs/execute") {
      try {
        const body = await readJsonBody(req);
        const parsed = workerJobRequestSchema.safeParse(body);
        if (!parsed.success) {
          return sendJson(res, 400, {
            error: "Invalid job payload.",
            details: parsed.error.flatten(),
          });
        }

        const urlValidation = validateTargetUrl(
          parsed.data.targetUrl,
          env.ALLOW_LOCALHOST_TARGETS
        );
        if (!urlValidation.valid) {
          return sendJson(res, 400, { error: urlValidation.error });
        }

        const record = jobManager.enqueue({
          ...parsed.data,
          targetUrl: urlValidation.url,
        });

        return sendJson(res, 202, {
          accepted: true,
          job: record,
        });
      } catch (err) {
        if (err instanceof QueueFullError) {
          return sendJson(res, 429, { error: err.message });
        }
        return sendJson(res, 400, {
          error: err instanceof Error ? err.message : "Malformed JSON payload.",
        });
      }
    }

    const jobMatch = pathname.match(/^\/jobs\/([0-9a-f-]{36})$/i);
    if (method === "GET" && jobMatch) {
      const record = jobManager.getJobStatus(jobMatch[1]);
      if (!record) {
        return sendJson(res, 404, { error: "Job not found." });
      }
      return sendJson(res, 200, { job: record });
    }

    const cancelMatch = pathname.match(/^\/jobs\/([0-9a-f-]{36})\/cancel$/i);
    if (method === "POST" && cancelMatch) {
      const result = jobManager.cancel(cancelMatch[1]);
      if (!result.found) {
        return sendJson(res, 404, { error: "Job not found." });
      }
      const alreadyFinished = result.status === "COMPLETED" || result.status === "FAILED";
      return sendJson(res, 200, {
        cancelled: !alreadyFinished,
        status: result.status,
        alreadyFinished,
      });
    }

    return sendJson(res, 404, { error: "Not found." });
  });

  return { server, jobManager, env };
}

// Start server when executed directly (not when imported by tests)
const isEntrypoint =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1]?.replace(/\\/g, "/").endsWith("/index.js");

const isTsxEntrypoint =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1]?.replace(/\\/g, "/").endsWith("/index.ts");

if (isEntrypoint || isTsxEntrypoint) {
  const { server, jobManager, env } = createWorkerApp();

  server.listen(env.WORKER_PORT, () => {
    logWorker("info", "Worker server listening", {
      port: env.WORKER_PORT,
      maxConcurrentRuns: env.MAX_CONCURRENT_RUNS,
    });
  });

  const gracefulShutdown = async (signalName: string) => {
    logWorker("info", `Received ${signalName}, shutting down worker gracefully`);
    await jobManager.shutdown();
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };

  process.on("SIGINT", () => void gracefulShutdown("SIGINT"));
  process.on("SIGTERM", () => void gracefulShutdown("SIGTERM"));
}
