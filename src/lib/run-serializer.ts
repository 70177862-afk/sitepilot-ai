import type { Prisma } from "@prisma/client";
import type {
  FailureEvidence,
  IssueCategory,
  IssueSeverity,
  RunStage,
  RunStatus,
  StepActionType,
  StepStatus,
  StoredAIAnalysis,
  StoredAIPlan,
  TelemetrySummary,
  TestDepth,
  ViewportPreset,
} from "@/types/testing";

export const runIncludeQuery = {
  steps: { orderBy: { stepNumber: "asc" as const } },
  issues: { orderBy: { createdAt: "asc" as const } },
} satisfies Prisma.TestRunInclude;

export type RunWithRelations = Prisma.TestRunGetPayload<{
  include: typeof runIncludeQuery;
}>;

export interface SerializedTestStep {
  id: string;
  stepNumber: number;
  actionType: StepActionType;
  description: string;
  selector: string | null;
  url: string | null;
  status: StepStatus;
  screenshotPath: string | null;
  errorDetail: string | null;
  durationMs: number | null;
  createdAt: string;
}

export interface SerializedDetectedIssue {
  id: string;
  stepId: string | null;
  category: IssueCategory;
  severity: IssueSeverity;
  title: string;
  explanation: string;
  reproductionSteps: string[];
  suggestedFix: string;
  evidence: FailureEvidence;
  createdAt: string;
}

export interface SerializedTestRun {
  id: string;
  targetUrl: string;
  domain: string;
  instructions: string | null;
  viewport: ViewportPreset;
  depth: TestDepth;
  maxSteps: number;
  status: RunStatus;
  currentStage: RunStage;
  healthScore: number | null;
  executiveSummary: string | null;
  errorMessage: string | null;
  aiProvider: string | null;
  aiModel: string | null;
  aiPlan: StoredAIPlan | null;
  aiAnalysis: StoredAIAnalysis | null;
  telemetrySummary: TelemetrySummary | null;
  startedAt: string | null;
  completedAt: string | null;
  lastEventAt: string | null;
  durationMs: number | null;
  createdAt: string;
  updatedAt: string;
  steps: SerializedTestStep[];
  issues: SerializedDetectedIssue[];
}

export function isTerminalRunStatus(status: RunStatus): boolean {
  return status === "COMPLETED" || status === "FAILED" || status === "CANCELLED";
}

export function serializeTestRun(run: RunWithRelations): SerializedTestRun {
  return {
    id: run.id,
    targetUrl: run.targetUrl,
    domain: run.domain,
    instructions: run.instructions,
    viewport: run.viewport,
    depth: run.depth,
    maxSteps: run.maxSteps,
    status: run.status,
    currentStage: run.currentStage,
    healthScore: run.healthScore,
    executiveSummary: run.executiveSummary,
    errorMessage: run.errorMessage,
    aiProvider: run.aiProvider,
    aiModel: run.aiModel,
    aiPlan: (run.aiPlan as StoredAIPlan | null) ?? null,
    aiAnalysis: (run.aiAnalysis as StoredAIAnalysis | null) ?? null,
    telemetrySummary: (run.telemetrySummary as TelemetrySummary | null) ?? null,
    startedAt: run.startedAt ? run.startedAt.toISOString() : null,
    completedAt: run.completedAt ? run.completedAt.toISOString() : null,
    lastEventAt: run.lastEventAt ? run.lastEventAt.toISOString() : null,
    durationMs: run.durationMs,
    createdAt: run.createdAt.toISOString(),
    updatedAt: run.updatedAt.toISOString(),
    steps: run.steps.map((step) => ({
      id: step.id,
      stepNumber: step.stepNumber,
      actionType: step.actionType,
      description: step.description,
      selector: step.selector,
      url: step.url,
      status: step.status,
      screenshotPath: step.screenshotPath,
      errorDetail: step.errorDetail,
      durationMs: step.durationMs,
      createdAt: step.createdAt.toISOString(),
    })),
    issues: run.issues.map((issue) => ({
      id: issue.id,
      stepId: issue.stepId,
      category: issue.category,
      severity: issue.severity,
      title: issue.title,
      explanation: issue.explanation,
      reproductionSteps: Array.isArray(issue.reproductionSteps)
        ? (issue.reproductionSteps as string[])
        : [],
      suggestedFix: issue.suggestedFix,
      evidence: issue.evidence as unknown as FailureEvidence,
      createdAt: issue.createdAt.toISOString(),
    })),
  };
}

export function computeRunFingerprint(run: SerializedTestRun): string {
  const stepSig = run.steps
    .map((s) => `${s.stepNumber}:${s.status}:${s.screenshotPath ?? ""}`)
    .join(",");
  return `${run.status}|${run.currentStage}|${run.lastEventAt ?? ""}|${run.updatedAt}|${run.issues.length}|${stepSig}`;
}
