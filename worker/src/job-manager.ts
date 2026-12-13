import { randomUUID } from "node:crypto";
import type { RunStatus, WorkerCallbackEvent, WorkerJobRequest } from "./contracts.js";
import type { WorkerEnv } from "./env.js";
import { logWorker } from "./logger.js";
import { BrowserManager } from "./automation/browser.js";
import {
  executePlaywrightRun,
  JobCancelledError,
  JobTimeoutError,
} from "./automation/executor.js";

export interface JobStatusRecord {
  runId: string;
  workerJobId: string;
  targetUrl: string;
  status: RunStatus;
  queuedAt: string;
  startedAt?: string;
  completedAt?: string;
  errorMessage?: string;
  healthScore?: number;
  issuesCount?: number;
}

interface InternalJob {
  request: WorkerJobRequest;
  record: JobStatusRecord;
  abortController: AbortController;
}

export class QueueFullError extends Error {
  constructor(message = "Worker job queue is full. Please retry shortly.") {
    super(message);
    this.name = "QueueFullError";
  }
}

export class JobManager {
  private readonly env: WorkerEnv;
  private readonly browserManager = new BrowserManager();
  private readonly jobs = new Map<string, InternalJob>();
  private readonly queue: InternalJob[] = [];
  private activeCount = 0;
  private shuttingDown = false;
  private readonly maxRetainedJobs = 200;

  constructor(env: WorkerEnv) {
    this.env = env;
  }

  public getStats(): { activeRuns: number; queuedRuns: number; maxConcurrentRuns: number } {
    return {
      activeRuns: this.activeCount,
      queuedRuns: this.queue.length,
      maxConcurrentRuns: this.env.MAX_CONCURRENT_RUNS,
    };
  }

  public getJobStatus(runId: string): JobStatusRecord | undefined {
    return this.jobs.get(runId)?.record;
  }

  public enqueue(request: WorkerJobRequest): JobStatusRecord {
    if (this.shuttingDown) {
      throw new Error("Worker is shutting down and cannot accept new jobs.");
    }

    const existing = this.jobs.get(request.runId);
    if (existing && (existing.record.status === "QUEUED" || existing.record.status === "RUNNING")) {
      return existing.record;
    }

    if (this.queue.length >= this.env.MAX_QUEUED_RUNS) {
      throw new QueueFullError();
    }

    this.evictOldCompletedJobs();

    const workerJobId = randomUUID();
    const record: JobStatusRecord = {
      runId: request.runId,
      workerJobId,
      targetUrl: request.targetUrl,
      status: "QUEUED",
      queuedAt: new Date().toISOString(),
    };

    const job: InternalJob = {
      request,
      record,
      abortController: new AbortController(),
    };

    this.jobs.set(request.runId, job);
    this.queue.push(job);

    logWorker("info", "Job enqueued", {
      runId: request.runId,
      workerJobId,
      targetUrl: request.targetUrl,
      queuedCount: this.queue.length,
    });

    this.pumpQueue();
    return record;
  }

  public cancel(runId: string): { found: boolean; status?: RunStatus } {
    const job = this.jobs.get(runId);
    if (!job) {
      return { found: false };
    }

    if (job.record.status === "QUEUED") {
      const idx = this.queue.indexOf(job);
      if (idx >= 0) {
        this.queue.splice(idx, 1);
      }
      job.record.status = "CANCELLED";
      job.record.completedAt = new Date().toISOString();
      void this.postCallback(job.request.callbackUrl, {
        type: "run:cancelled",
        runId,
        durationMs: 0,
        timestamp: new Date().toISOString(),
      });
      return { found: true, status: "CANCELLED" };
    }

    if (job.record.status === "RUNNING") {
      job.abortController.abort(new JobCancelledError("Cancelled by user request."));
      return { found: true, status: "RUNNING" };
    }

    return { found: true, status: job.record.status };
  }

  private pumpQueue(): void {
    while (!this.shuttingDown && this.activeCount < this.env.MAX_CONCURRENT_RUNS && this.queue.length > 0) {
      const next = this.queue.shift();
      if (!next) break;

      this.activeCount += 1;
      void this.runJob(next).finally(() => {
        this.activeCount = Math.max(0, this.activeCount - 1);
        this.pumpQueue();
      });
    }
  }

  private async runJob(job: InternalJob): Promise<void> {
    const startMs = Date.now();
    job.record.status = "RUNNING";
    job.record.startedAt = new Date().toISOString();

    const effectiveTimeoutMs =
      job.request.depth === "SMOKE"
        ? Math.min(this.env.RUN_TIMEOUT_MS, 120000)
        : this.env.RUN_TIMEOUT_MS;

    const timeoutHandle = setTimeout(() => {
      job.abortController.abort(
        new JobTimeoutError(`Run timed out after ${effectiveTimeoutMs}ms.`)
      );
    }, effectiveTimeoutMs);

    const emit = async (event: WorkerCallbackEvent) => {
      return this.postCallback(job.request.callbackUrl, event);
    };

    try {
      await emit({
        type: "run:started",
        runId: job.request.runId,
        workerJobId: job.record.workerJobId,
        timestamp: new Date().toISOString(),
      });

      const result = await executePlaywrightRun({
        job: job.request,
        env: this.env,
        browserManager: this.browserManager,
        signal: job.abortController.signal,
        emit,
      });

      if (job.abortController.signal.aborted) {
        const reason = job.abortController.signal.reason;
        throw reason instanceof JobTimeoutError
          ? reason
          : new JobCancelledError(
              reason instanceof Error ? reason.message : "Test run was cancelled."
            );
      }

      const durationMs = Date.now() - startMs;
      const delivered = await emit({
        type: "run:completed",
        runId: job.request.runId,
        healthScore: result.healthScore,
        executiveSummary: result.executiveSummary,
        telemetrySummary: result.telemetrySummary,
        issues: result.issues,
        incompleteFlows: result.incompleteFlows,
        durationMs,
        timestamp: new Date().toISOString(),
      });

      if (!delivered) {
        if (job.abortController.signal.aborted) {
          throw new JobCancelledError("Cancelled by user request.");
        }
        await emit({
          type: "run:failed",
          runId: job.request.runId,
          errorMessage:
            "Playwright run finished, but final report delivery to the web API failed or timed out.",
          durationMs,
          timestamp: new Date().toISOString(),
        });
      }

      const hasIncomplete = Boolean(result.incompleteFlows && result.incompleteFlows.length > 0);
      job.record.status = hasIncomplete ? "FAILED" : "COMPLETED";
      if (hasIncomplete) {
        job.record.errorMessage = `Incomplete test coverage: ${result.incompleteFlows!.join("; ")}`;
      }
      job.record.completedAt = new Date().toISOString();
      job.record.healthScore = result.healthScore;
      job.record.issuesCount = result.issues.length;
    } catch (err) {
      const durationMs = Date.now() - startMs;

      if (err instanceof JobCancelledError) {
        logWorker("warn", "Job cancelled", { runId: job.request.runId, durationMs });

        await emit({
          type: "run:cancelled",
          runId: job.request.runId,
          durationMs,
          timestamp: new Date().toISOString(),
        });

        job.record.status = "CANCELLED";
        job.record.completedAt = new Date().toISOString();
      } else {
        const errorMessage = err instanceof Error ? err.message : String(err);
        logWorker("error", "Job execution failed", {
          runId: job.request.runId,
          errorMessage,
          durationMs,
        });

        await emit({
          type: "run:failed",
          runId: job.request.runId,
          errorMessage,
          durationMs,
          timestamp: new Date().toISOString(),
        });

        job.record.status = "FAILED";
        job.record.errorMessage = errorMessage;
        job.record.completedAt = new Date().toISOString();
      }
    } finally {
      clearTimeout(timeoutHandle);
    }
  }

  private async postCallback(callbackUrl: string, event: WorkerCallbackEvent): Promise<boolean> {
    const maxAttempts = 3;
    // `run:completed` triggers AI analysis + artifact reads on the web server and needs a longer timeout
    const timeoutMs = event.type === "run:completed" ? 55000 : 15000;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await fetch(callbackUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Worker-Secret": this.env.WORKER_SHARED_SECRET,
          },
          body: JSON.stringify(event),
          signal: AbortSignal.timeout(timeoutMs),
        });

        if (response.ok) {
          return true;
        }

        const errorBody = await response.text().catch(() => "");

        // Do not retry 4xx errors
        if (response.status >= 400 && response.status < 500) {
          logWorker("error", "Callback rejected by web app", {
            runId: event.runId,
            eventType: event.type,
            status: response.status,
            errorBody: errorBody.slice(0, 300),
          });
          return false;
        }

        logWorker("warn", "Web app callback returned 5xx; retrying", {
          runId: event.runId,
          eventType: event.type,
          status: response.status,
          attempt,
          errorBody: errorBody.slice(0, 300),
        });

        if (attempt === maxAttempts) {
          logWorker("error", "Callback failed with 5xx after retries", {
            runId: event.runId,
            eventType: event.type,
            status: response.status,
          });
          return false;
        }
      } catch (err) {
        logWorker(attempt === maxAttempts ? "error" : "warn", "Worker callback request error", {
          runId: event.runId,
          eventType: event.type,
          attempt,
          error: err instanceof Error ? err.message : String(err),
        });
        if (attempt === maxAttempts) {
          return false;
        }
      }

      await new Promise((resolve) => setTimeout(resolve, attempt * 400));
    }

    return false;
  }

  private evictOldCompletedJobs(): void {
    if (this.jobs.size <= this.maxRetainedJobs) return;
    for (const [id, entry] of this.jobs.entries()) {
      if (
        entry.record.status === "COMPLETED" ||
        entry.record.status === "FAILED" ||
        entry.record.status === "CANCELLED"
      ) {
        this.jobs.delete(id);
        if (this.jobs.size <= this.maxRetainedJobs) break;
      }
    }
  }

  public async shutdown(): Promise<void> {
    this.shuttingDown = true;
    for (const job of this.jobs.values()) {
      if (job.record.status === "RUNNING") {
        job.abortController.abort(new JobCancelledError("Worker shutting down."));
      }
    }
    await this.browserManager.shutdown();
  }
}
