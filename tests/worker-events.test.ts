import { describe, it } from "node:test";
import assert from "node:assert/strict";

type StepStatus = "PENDING" | "RUNNING" | "PASSED" | "FAILED" | "SKIPPED";
type RunStatus = "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED" | "CANCELLED";

interface SimulatedStep {
  stepNumber: number;
  status: StepStatus;
  errorDetail?: string | null;
}

interface SimulatedRun {
  status: RunStatus;
  steps: SimulatedStep[];
}

/**
 * Mirrors the exact state-transition & terminal finalization invariants enforced by
 * `src/app/api/worker/runs/[runId]/events/route.ts` so every terminal run has 0 RUNNING steps.
 */
function applyStepUpdate(run: SimulatedRun, stepNumber: number, status: StepStatus): void {
  if (run.status === "COMPLETED" || run.status === "FAILED" || run.status === "CANCELLED") {
    return;
  }
  const existing = run.steps.find((s) => s.stepNumber === stepNumber);
  if (existing) {
    const existingIsTerminal =
      existing.status === "PASSED" || existing.status === "FAILED" || existing.status === "SKIPPED";
    const incomingIsNonTerminal = status === "PENDING" || status === "RUNNING";
    if (existingIsTerminal && incomingIsNonTerminal) {
      return;
    }
    existing.status = status;
  } else {
    run.steps.push({ stepNumber, status });
  }
}

function applyRunTerminal(
  run: SimulatedRun,
  event: "run:completed" | "run:failed" | "run:cancelled",
  options?: { incompleteFlows?: string[]; errorMessage?: string }
): { ignored: boolean } {
  if (run.status === "COMPLETED" || run.status === "FAILED" || run.status === "CANCELLED") {
    return { ignored: true };
  }

  for (const step of run.steps) {
    if (event === "run:completed") {
      if (step.status === "RUNNING") {
        step.status = "FAILED";
        step.errorDetail = "Step did not report completion before the run finalized.";
      } else if (step.status === "PENDING") {
        step.status = "SKIPPED";
      }
    } else if (event === "run:failed") {
      if (step.status === "RUNNING") {
        step.status = "FAILED";
        step.errorDetail = options?.errorMessage ?? "Run failed";
      } else if (step.status === "PENDING") {
        step.status = "SKIPPED";
      }
    } else {
      if (step.status === "RUNNING" || step.status === "PENDING") {
        step.status = "SKIPPED";
      }
    }
  }

  if (event === "run:completed") {
    run.status =
      options?.incompleteFlows && options.incompleteFlows.length > 0 ? "FAILED" : "COMPLETED";
  } else if (event === "run:failed") {
    run.status = "FAILED";
  } else {
    run.status = "CANCELLED";
  }

  return { ignored: false };
}

describe("Worker completion & step finalization invariants", () => {
  it("1. handles normal successful completion with all steps PASSED", () => {
    const run: SimulatedRun = { status: "RUNNING", steps: [] };
    applyStepUpdate(run, 1, "RUNNING");
    applyStepUpdate(run, 1, "PASSED");
    applyStepUpdate(run, 2, "RUNNING");
    applyStepUpdate(run, 2, "PASSED");
    const res = applyRunTerminal(run, "run:completed");
    assert.equal(res.ignored, false);
    assert.equal(run.status, "COMPLETED");
    assert.equal(run.steps.some((s) => s.status === "RUNNING"), false);
  });

  it("2. finalizes RUNNING steps as FAILED and PENDING as SKIPPED on failed execution", () => {
    const run: SimulatedRun = {
      status: "RUNNING",
      steps: [
        { stepNumber: 1, status: "PASSED" },
        { stepNumber: 2, status: "RUNNING" },
        { stepNumber: 3, status: "PENDING" },
      ],
    };
    applyRunTerminal(run, "run:failed", { errorMessage: "Navigation timed out" });
    assert.equal(run.status, "FAILED");
    assert.equal(run.steps[1].status, "FAILED");
    assert.equal(run.steps[2].status, "SKIPPED");
  });

  it("3. marks RUNNING and PENDING steps as SKIPPED on cancellation", () => {
    const run: SimulatedRun = {
      status: "RUNNING",
      steps: [
        { stepNumber: 1, status: "PASSED" },
        { stepNumber: 2, status: "RUNNING" },
        { stepNumber: 3, status: "PENDING" },
      ],
    };
    applyRunTerminal(run, "run:cancelled");
    assert.equal(run.status, "CANCELLED");
    assert.equal(run.steps[1].status, "SKIPPED");
    assert.equal(run.steps[2].status, "SKIPPED");
  });

  it("4. ignores out-of-order late RUNNING callback after step already PASSED (worker interruption/race)", () => {
    const run: SimulatedRun = { status: "RUNNING", steps: [] };
    applyStepUpdate(run, 4, "PASSED");
    applyStepUpdate(run, 4, "RUNNING");
    applyRunTerminal(run, "run:completed");
    assert.equal(run.status, "COMPLETED");
    assert.equal(run.steps[0].status, "PASSED");
  });

  it("5. ignores duplicate completion callbacks idempotently", () => {
    const run: SimulatedRun = {
      status: "RUNNING",
      steps: [{ stepNumber: 1, status: "PASSED" }],
    };
    const first = applyRunTerminal(run, "run:completed");
    const second = applyRunTerminal(run, "run:completed");
    assert.equal(first.ignored, false);
    assert.equal(second.ignored, true);
    assert.equal(run.status, "COMPLETED");
  });

  it("6. never leaves a RUNNING step when run completes with an unfinished step", () => {
    const run: SimulatedRun = {
      status: "RUNNING",
      steps: [
        { stepNumber: 1, status: "PASSED" },
        { stepNumber: 2, status: "RUNNING" },
      ],
    };
    applyRunTerminal(run, "run:completed");
    assert.equal(run.steps.some((s) => s.status === "RUNNING"), false);
    assert.equal(run.steps[1].status, "FAILED");
  });
});
