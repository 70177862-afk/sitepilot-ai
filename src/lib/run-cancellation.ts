import type { RunStatus } from "@prisma/client";

export interface CancelRunOutcome {
  ok: boolean;
  httpStatus: number;
  cancelled: boolean;
  status?: RunStatus;
  alreadyCancelled?: boolean;
  alreadyFinished?: boolean;
  workerStatus?: string;
  error?: string;
}

export interface CancelRunDeps {
  findRun: (runId: string, userId: string) => Promise<{ id: string; status: RunStatus } | null>;
  cancelWorker: (runId: string) => Promise<{ cancelled: boolean; status?: string }>;
  markCancelledInDb: (runId: string, now: Date) => Promise<RunStatus>;
  notifyUpdated: (runId: string) => void;
  warn?: (message: string, err: unknown) => void;
}

export async function cancelRunForUser(
  runId: string,
  userId: string,
  deps: CancelRunDeps
): Promise<CancelRunOutcome> {
  const run = await deps.findRun(runId, userId);
  if (!run) {
    return {
      ok: false,
      httpStatus: 404,
      cancelled: false,
      error: "Test run not found",
    };
  }

  if (run.status === "CANCELLED") {
    return {
      ok: true,
      httpStatus: 200,
      cancelled: true,
      status: "CANCELLED",
      alreadyCancelled: true,
    };
  }

  if (run.status === "COMPLETED" || run.status === "FAILED") {
    return {
      ok: true,
      httpStatus: 200,
      cancelled: false,
      status: run.status,
      alreadyFinished: true,
    };
  }

  let workerStatus = "UNREACHABLE";
  try {
    const workerResult = await deps.cancelWorker(run.id);
    workerStatus = workerResult.status ?? (workerResult.cancelled ? "CANCELLED" : "NOT_FOUND");
  } catch (err) {
    deps.warn?.("[cancel] Worker cancel request failed; cancelling run in database:", err);
  }

  const finalStatus = await deps.markCancelledInDb(run.id, new Date());
  deps.notifyUpdated(run.id);

  if (finalStatus === "COMPLETED" || finalStatus === "FAILED") {
    return {
      ok: true,
      httpStatus: 200,
      cancelled: false,
      status: finalStatus,
      alreadyFinished: true,
      workerStatus,
    };
  }

  return {
    ok: true,
    httpStatus: 200,
    cancelled: true,
    status: finalStatus,
    workerStatus,
  };
}
