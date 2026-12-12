import { getEnv, requireEnv } from "./env";
import type { WorkerJobRequest } from "@/types/testing";

export interface WorkerHealthResponse {
  status: "ok" | "unreachable";
  service?: string;
  activeRuns?: number;
  queuedRuns?: number;
  maxConcurrentRuns?: number;
  error?: string;
}

export interface WorkerDispatchResponse {
  accepted: boolean;
  job?: {
    runId: string;
    workerJobId: string;
    status: string;
  };
}

export async function checkWorkerHealth(): Promise<WorkerHealthResponse> {
  const { WORKER_URL } = getEnv();

  try {
    const response = await fetch(`${WORKER_URL}/health`, {
      method: "GET",
      signal: AbortSignal.timeout(3000),
      cache: "no-store",
    });

    if (!response.ok) {
      return { status: "unreachable", error: `HTTP ${response.status}` };
    }

    const data = (await response.json()) as Omit<WorkerHealthResponse, "status">;
    return { status: "ok", ...data };
  } catch (err) {
    return {
      status: "unreachable",
      error: err instanceof Error ? err.message : "Worker unreachable",
    };
  }
}

export async function dispatchWorkerJob(
  payload: WorkerJobRequest
): Promise<WorkerDispatchResponse> {
  const { WORKER_URL } = getEnv();
  const sharedSecret = requireEnv("WORKER_SHARED_SECRET");

  const response = await fetch(`${WORKER_URL}/jobs/execute`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Worker-Secret": sharedSecret,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Worker rejected job (${response.status}): ${text || response.statusText}`);
  }

  return (await response.json()) as WorkerDispatchResponse;
}

export async function cancelWorkerJob(runId: string): Promise<{ cancelled: boolean; status?: string }> {
  const { WORKER_URL } = getEnv();
  const sharedSecret = requireEnv("WORKER_SHARED_SECRET");

  const response = await fetch(`${WORKER_URL}/jobs/${encodeURIComponent(runId)}/cancel`, {
    method: "POST",
    headers: {
      "X-Worker-Secret": sharedSecret,
    },
    signal: AbortSignal.timeout(5000),
  });

  if (response.status === 404) {
    return { cancelled: false };
  }

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Worker cancel failed (${response.status}): ${text || response.statusText}`);
  }

  return (await response.json()) as { cancelled: boolean; status?: string };
}
