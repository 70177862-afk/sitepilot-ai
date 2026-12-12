import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { notifyRunUpdated, subscribeToRun } from "../src/lib/run-events";
import {
  computeRunFingerprint,
  isTerminalRunStatus,
  serializeTestRun,
  type RunWithRelations,
} from "../src/lib/run-serializer";

describe("Run event bus", () => {
  it("notifies subscribed listeners and cleans up on unsubscribe", () => {
    let count = 0;
    const unsubscribe = subscribeToRun("run-123", () => {
      count += 1;
    });

    notifyRunUpdated("run-123");
    notifyRunUpdated("other-run");
    assert.equal(count, 1);

    unsubscribe();
    notifyRunUpdated("run-123");
    assert.equal(count, 1);
  });
});

describe("Run serializer & fingerprint", () => {
  const baseRun: RunWithRelations = {
    id: "00000000-0000-4000-8000-000000000001",
    userId: "user-1",
    targetUrl: "https://example.com/",
    domain: "example.com",
    instructions: null,
    viewport: "DESKTOP",
    depth: "STANDARD",
    maxSteps: 12,
    status: "RUNNING",
    currentStage: "EXECUTE",
    workerJobId: "job-1",
    domSnapshot: null,
    aiProvider: "gemini",
    aiModel: "gemini-2.5-flash",
    aiPlan: null,
    aiAnalysis: null,
    healthScore: null,
    executiveSummary: null,
    telemetrySummary: { consoleErrors: 0, consoleWarnings: 0, pageErrors: 0, failedRequests: 0, httpErrors: 0, brokenLinks: 0, linksChecked: 0, loadTimeMs: 120 },
    errorMessage: null,
    lastEventAt: new Date("2026-12-12T10:00:00.000Z"),
    startedAt: new Date("2026-12-12T10:00:00.000Z"),
    completedAt: null,
    durationMs: null,
    createdAt: new Date("2026-12-12T10:00:00.000Z"),
    updatedAt: new Date("2026-12-12T10:00:00.000Z"),
    steps: [
      {
        id: "step-1",
        runId: "00000000-0000-4000-8000-000000000001",
        stepNumber: 1,
        actionType: "NAVIGATE",
        description: "Navigate to https://example.com/",
        selector: null,
        url: "https://example.com/",
        status: "PASSED",
        screenshotPath: "runs/00000000-0000-4000-8000-000000000001/step-1.png",
        errorDetail: null,
        durationMs: 150,
        createdAt: new Date("2026-12-12T10:00:00.000Z"),
      },
    ],
    issues: [],
  };

  it("detects terminal states accurately", () => {
    assert.equal(isTerminalRunStatus("QUEUED"), false);
    assert.equal(isTerminalRunStatus("RUNNING"), false);
    assert.equal(isTerminalRunStatus("COMPLETED"), true);
    assert.equal(isTerminalRunStatus("FAILED"), true);
    assert.equal(isTerminalRunStatus("CANCELLED"), true);
  });

  it("changes fingerprint when steps or status change", () => {
    const serialized = serializeTestRun(baseRun);
    const fp1 = computeRunFingerprint(serialized);
    const fp2 = computeRunFingerprint({
      ...serialized,
      steps: [{ ...serialized.steps[0], status: "FAILED" }],
    });
    assert.notEqual(fp1, fp2);
  });
});
