import { prisma } from "@/db/prisma";
import { extractQualityFindings, type QualityFinding } from "@/lib/quality-findings";
import type {
  IssueCategory,
  IssueSeverity,
  StoredAIAnalysis,
  StoredAIPlan,
  TelemetrySummary,
} from "@/types/testing";

export interface WorkspaceRunSummary {
  id: string;
  targetUrl: string;
  domain: string;
  instructions: string | null;
  viewport: string;
  depth: string;
  status: string;
  currentStage: string;
  healthScore: number | null;
  executiveSummary: string | null;
  aiProvider: string | null;
  aiModel: string | null;
  aiSource: "ai" | "fallback" | null;
  durationMs: number | null;
  createdAt: string;
  completedAt: string | null;
  telemetrySummary: TelemetrySummary | null;
  stepsCount: number;
  runtimeIssuesCount: number;
  qualityFindings: QualityFinding[];
}

export interface WorkspaceRuntimeIssue {
  id: string;
  runId: string;
  targetUrl: string;
  domain: string;
  runCreatedAt: string;
  category: IssueCategory;
  severity: IssueSeverity;
  title: string;
  explanation: string;
  suggestedFix: string;
  pageUrl: string;
  screenshotPath: string | null;
}

export interface WorkspaceQualityIssue extends QualityFinding {
  runId: string;
  targetUrl: string;
  domain: string;
  runCreatedAt: string;
}

export interface WorkspaceEvidenceItem {
  id: string;
  runId: string;
  targetUrl: string;
  domain: string;
  runCreatedAt: string;
  stepNumber: number;
  actionType: string;
  description: string;
  status: string;
  screenshotPath: string;
}

export async function getUserWorkspaceRuns(
  userId: string,
  limit = 60
): Promise<WorkspaceRunSummary[]> {
  const records = await prisma.testRun.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      targetUrl: true,
      domain: true,
      instructions: true,
      viewport: true,
      depth: true,
      status: true,
      currentStage: true,
      healthScore: true,
      executiveSummary: true,
      aiProvider: true,
      aiModel: true,
      aiAnalysis: true,
      aiPlan: true,
      durationMs: true,
      createdAt: true,
      completedAt: true,
      telemetrySummary: true,
      _count: {
        select: {
          steps: true,
          issues: true,
        },
      },
    },
  });

  return records.map((run) => {
    const telemetry = (run.telemetrySummary as TelemetrySummary | null) ?? null;
    const analysis = (run.aiAnalysis as StoredAIAnalysis | null) ?? null;
    const plan = (run.aiPlan as StoredAIPlan | null) ?? null;
    const aiSource: "ai" | "fallback" | null =
      analysis?.source === "ai"
        ? "ai"
        : analysis?.source === "fallback" || plan?.source === "fallback"
          ? "fallback"
          : null;

    return {
      id: run.id,
      targetUrl: run.targetUrl,
      domain: run.domain,
      instructions: run.instructions,
      viewport: run.viewport,
      depth: run.depth,
      status: run.status,
      currentStage: run.currentStage,
      healthScore: run.healthScore,
      executiveSummary: run.executiveSummary,
      aiProvider: run.aiProvider,
      aiModel: run.aiModel,
      aiSource,
      durationMs: run.durationMs,
      createdAt: run.createdAt.toISOString(),
      completedAt: run.completedAt ? run.completedAt.toISOString() : null,
      telemetrySummary: telemetry,
      stepsCount: run._count.steps,
      runtimeIssuesCount: run._count.issues,
      qualityFindings: extractQualityFindings(telemetry, run.targetUrl),
    };
  });
}

export async function getUserWorkspaceIssues(userId: string): Promise<{
  runtimeIssues: WorkspaceRuntimeIssue[];
  qualityIssues: WorkspaceQualityIssue[];
}> {
  const [runs, dbIssues] = await Promise.all([
    getUserWorkspaceRuns(userId, 50),
    prisma.detectedIssue.findMany({
      where: { run: { userId } },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        runId: true,
        category: true,
        severity: true,
        title: true,
        explanation: true,
        suggestedFix: true,
        evidence: true,
        run: {
          select: {
            targetUrl: true,
            domain: true,
            createdAt: true,
          },
        },
      },
    }),
  ]);

  const runtimeIssues: WorkspaceRuntimeIssue[] = dbIssues.map((item) => {
    const ev = (item.evidence as { pageUrl?: string; screenshotPath?: string } | null) ?? {};
    return {
      id: item.id,
      runId: item.runId,
      targetUrl: item.run.targetUrl,
      domain: item.run.domain,
      runCreatedAt: item.run.createdAt.toISOString(),
      category: item.category as IssueCategory,
      severity: item.severity as IssueSeverity,
      title: item.title,
      explanation: item.explanation,
      suggestedFix: item.suggestedFix,
      pageUrl: ev.pageUrl ?? item.run.targetUrl,
      screenshotPath: ev.screenshotPath ?? null,
    };
  });

  const qualityIssues: WorkspaceQualityIssue[] = runs.flatMap((run) =>
    run.qualityFindings.map((finding) => ({
      ...finding,
      id: `${run.id}:${finding.id}`,
      runId: run.id,
      targetUrl: run.targetUrl,
      domain: run.domain,
      runCreatedAt: run.createdAt,
    }))
  );

  return { runtimeIssues, qualityIssues };
}

export async function getUserEvidenceGallery(
  userId: string,
  limit = 60
): Promise<WorkspaceEvidenceItem[]> {
  const steps = await prisma.testStep.findMany({
    where: {
      screenshotPath: { not: null },
      run: { userId },
    },
    orderBy: [{ createdAt: "desc" }, { stepNumber: "asc" }],
    take: limit,
    select: {
      id: true,
      runId: true,
      stepNumber: true,
      actionType: true,
      description: true,
      status: true,
      screenshotPath: true,
      run: {
        select: {
          targetUrl: true,
          domain: true,
          createdAt: true,
        },
      },
    },
  });

  return steps
    .filter((s): s is typeof s & { screenshotPath: string } => Boolean(s.screenshotPath))
    .map((s) => ({
      id: s.id,
      runId: s.runId,
      targetUrl: s.run.targetUrl,
      domain: s.run.domain,
      runCreatedAt: s.run.createdAt.toISOString(),
      stepNumber: s.stepNumber,
      actionType: s.actionType,
      description: s.description,
      status: s.status,
      screenshotPath: s.screenshotPath,
    }));
}
