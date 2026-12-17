import type { SerializedTestRun } from "@/lib/run-serializer";
import { isBrowserRuntimeCategory } from "@/lib/issue-classification";
import { extractQualityFindings } from "@/lib/quality-findings";
import { detectInstructionUrlMismatch } from "./markdown";

export function generateJsonReport(run: SerializedTestRun): string {
  const qualityFindings = extractQualityFindings(run.telemetrySummary, run.targetUrl);
  const runtimeIssues = run.issues.filter((i) => isBrowserRuntimeCategory(i.category));
  const failedAssertions = run.issues.filter((i) => !isBrowserRuntimeCategory(i.category));
  const payload = {
    schemaVersion: "1.0",
    exportedAt: new Date().toISOString(),
    generator: "SitePilot AI",
    run: {
      id: run.id,
      targetUrl: run.targetUrl,
      domain: run.domain,
      instructions: run.instructions,
      instructionUrlMismatch: detectInstructionUrlMismatch(run.targetUrl, run.instructions),
      viewport: run.viewport,
      depth: run.depth,
      maxSteps: run.maxSteps,
      status: run.status,
      currentStage: run.currentStage,
      healthScore: run.healthScore,
      durationMs: run.durationMs,
      createdAt: run.createdAt,
      startedAt: run.startedAt,
      completedAt: run.completedAt,
    },
    executiveSummary: run.executiveSummary,
    aiStatus: {
      provider: run.aiProvider ?? run.aiAnalysis?.provider ?? run.aiPlan?.provider ?? null,
      model: run.aiModel ?? run.aiAnalysis?.model ?? run.aiPlan?.model ?? null,
      planSource: run.aiPlan?.source ?? null,
      analysisSource: run.aiAnalysis?.source ?? null,
      degradedReason: run.aiAnalysis?.degradedReason ?? run.aiPlan?.degradedReason ?? null,
    },
    aiPlan: run.aiPlan,
    aiAnalysis: run.aiAnalysis,
    telemetrySummary: run.telemetrySummary,
    issueCounts: {
      runtimeErrors: runtimeIssues.length,
      failedAssertions: failedAssertions.length,
      runtimeIssues: run.issues.length,
      qualityFindings: qualityFindings.length,
      totalDetectedIssues: run.issues.length + qualityFindings.length,
    },
    runtimeErrors: runtimeIssues,
    failedAssertions,
    issues: run.issues,
    qualityFindings,
    steps: run.steps,
  };

  return JSON.stringify(payload, null, 2);
}
