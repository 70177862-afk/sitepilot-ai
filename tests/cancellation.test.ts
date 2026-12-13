import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cancelRunForUser } from "../src/lib/run-cancellation";

describe("Run cancellation flow", () => {
  it("cancels an active RUNNING run, notifies worker, and marks DB CANCELLED", async () => {
    let workerCalled = 0;
    let dbCancelled = 0;
    let sseNotified = 0;

    const result = await cancelRunForUser("run-1", "user-1", {
      findRun: async () => ({ id: "run-1", status: "RUNNING" }),
      cancelWorker: async () => {
        workerCalled += 1;
        return { cancelled: true, status: "RUNNING" };
      },
      markCancelledInDb: async () => {
        dbCancelled += 1;
        return "CANCELLED";
      },
      notifyUpdated: () => {
        sseNotified += 1;
      },
    });

    assert.equal(result.ok, true);
    assert.equal(result.httpStatus, 200);
    assert.equal(result.cancelled, true);
    assert.equal(result.status, "CANCELLED");
    assert.equal(workerCalled, 1);
    assert.equal(dbCancelled, 1);
    assert.equal(sseNotified, 1);
  });

  it("still cancels run in DB when worker is unreachable or times out", async () => {
    let dbCancelled = 0;
    let warned = false;

    const result = await cancelRunForUser("run-2", "user-1", {
      findRun: async () => ({ id: "run-2", status: "QUEUED" }),
      cancelWorker: async () => {
        throw new Error("Worker request timed out");
      },
      markCancelledInDb: async () => {
        dbCancelled += 1;
        return "CANCELLED";
      },
      notifyUpdated: () => {},
      warn: () => {
        warned = true;
      },
    });

    assert.equal(result.ok, true);
    assert.equal(result.httpStatus, 200);
    assert.equal(result.cancelled, true);
    assert.equal(result.status, "CANCELLED");
    assert.equal(result.workerStatus, "UNREACHABLE");
    assert.equal(dbCancelled, 1);
    assert.equal(warned, true);
  });

  it("is idempotent for an already CANCELLED run", async () => {
    let workerCalled = 0;

    const result = await cancelRunForUser("run-3", "user-1", {
      findRun: async () => ({ id: "run-3", status: "CANCELLED" }),
      cancelWorker: async () => {
        workerCalled += 1;
        return { cancelled: true };
      },
      markCancelledInDb: async () => "CANCELLED",
      notifyUpdated: () => {},
    });

    assert.equal(result.ok, true);
    assert.equal(result.httpStatus, 200);
    assert.equal(result.cancelled, true);
    assert.equal(result.alreadyCancelled, true);
    assert.equal(result.status, "CANCELLED");
    assert.equal(workerCalled, 0);
  });

  it("handles already COMPLETED or FAILED runs gracefully without overwriting", async () => {
    let dbCancelled = 0;

    const result = await cancelRunForUser("run-4", "user-1", {
      findRun: async () => ({ id: "run-4", status: "COMPLETED" }),
      cancelWorker: async () => ({ cancelled: false }),
      markCancelledInDb: async () => {
        dbCancelled += 1;
        return "CANCELLED";
      },
      notifyUpdated: () => {},
    });

    assert.equal(result.ok, true);
    assert.equal(result.httpStatus, 200);
    assert.equal(result.cancelled, false);
    assert.equal(result.alreadyFinished, true);
    assert.equal(result.status, "COMPLETED");
    assert.equal(dbCancelled, 0);
  });

  it("returns 404 when run does not exist for user", async () => {
    const result = await cancelRunForUser("missing", "user-1", {
      findRun: async () => null,
      cancelWorker: async () => ({ cancelled: false }),
      markCancelledInDb: async () => "CANCELLED",
      notifyUpdated: () => {},
    });

    assert.equal(result.ok, false);
    assert.equal(result.httpStatus, 404);
  });
});
