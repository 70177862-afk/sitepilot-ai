import { getAIProvider } from "./index";
import { checkUserAIQuota } from "./limits";
import { buildFallbackTestPlan, validateAndSanitizeTestPlan } from "./plan-validator";
import type { AIWebsiteAnalysis } from "./schemas";
import type { ScreenshotAttachment } from "./types";
import type {
  AIRecommendation,
  DomSnapshot,
  PlannedAction,
  RawDetectedIssuePayload,
  StoredAIAnalysis,
  StoredAIPlan,
  TelemetrySummary,
  TestDepth,
  ViewportPreset,
} from "@/types/testing";

export async function generateValidatedPlanForRun(params: {
  userId: string;
  targetUrl: string;
  instructions?: string;
  viewport: ViewportPreset;
  depth: TestDepth;
  maxSteps: number;
  domSnapshot: DomSnapshot;
}): Promise<{
  plannedSteps: PlannedAction[];
  storedPlan: StoredAIPlan;
}> {
  const provider = getAIProvider();
  const { userId, targetUrl, instructions, viewport, depth, maxSteps, domSnapshot } = params;

  if (!provider.isConfigured()) {
    const fallback = buildFallbackTestPlan({ domSnapshot, depth, maxSteps, instructions });
    return {
      plannedSteps: fallback.steps,
      storedPlan: {
        provider: provider.name,
        model: provider.model,
        source: "fallback",
        objective: fallback.objective,
        steps: fallback.steps,
        degradedReason: "GEMINI_API_KEY is not configured; executed deterministic checks.",
        plannedAt: new Date().toISOString(),
      },
    };
  }

  const quota = await checkUserAIQuota(userId);
  if (!quota.allowed) {
    const fallback = buildFallbackTestPlan({ domSnapshot, depth, maxSteps, instructions });
    return {
      plannedSteps: fallback.steps,
      storedPlan: {
        provider: provider.name,
        model: provider.model,
        source: "fallback",
        objective: fallback.objective,
        steps: fallback.steps,
        degradedReason: `Daily AI usage limit reached (${quota.usedLast24h}/${quota.limit}); executed deterministic checks.`,
        plannedAt: new Date().toISOString(),
      },
    };
  }

  try {
    const rawPlan = await provider.generateTestPlan({
      targetUrl,
      instructions,
      viewport,
      depth,
      maxSteps,
      domSnapshot,
    });

    const validated = validateAndSanitizeTestPlan({
      rawPlan,
      targetUrl,
      instructions,
      maxSteps,
      domSnapshot,
      depth,
    });

    return {
      plannedSteps: validated.steps,
      storedPlan: {
        provider: provider.name,
        model: provider.model,
        source: validated.valid ? "ai" : "fallback",
        objective: validated.objective,
        steps: validated.steps,
        ...(validated.rejectedReasons.length > 0
          ? { degradedReason: validated.rejectedReasons.join(" ") }
          : {}),
        plannedAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    const fallback = buildFallbackTestPlan({ domSnapshot, depth, maxSteps, instructions });
    return {
      plannedSteps: fallback.steps,
      storedPlan: {
        provider: provider.name,
        model: provider.model,
        source: "fallback",
        objective: fallback.objective,
        steps: fallback.steps,
        degradedReason:
          err instanceof Error
            ? `AI planning fallback (${err.message})`
            : "AI planning failed; executed deterministic checks.",
        plannedAt: new Date().toISOString(),
      },
    };
  }
}

export async function analyzeCompletedRunWithAI(params: {
  userId: string;
  targetUrl: string;
  instructions?: string;
  viewport: ViewportPreset;
  depth: TestDepth;
  passedSteps: number;
  failedSteps: number;
  stepSummaries: string[];
  domSnapshot?: DomSnapshot;
  telemetrySummary: TelemetrySummary;
  observedIssues: RawDetectedIssuePayload[];
  fallbackSummary: string;
  screenshots: ScreenshotAttachment[];
}): Promise<{
  executiveSummary: string;
  enrichedIssues: RawDetectedIssuePayload[];
  storedAnalysis: StoredAIAnalysis;
}> {
  const provider = getAIProvider();
  const {
    userId,
    targetUrl,
    instructions,
    viewport,
    depth,
    passedSteps,
    failedSteps,
    stepSummaries,
    domSnapshot,
    telemetrySummary,
    observedIssues,
    fallbackSummary,
    screenshots,
  } = params;

  if (!provider.isConfigured()) {
    return buildDeterministicFallbackAnalysis({
      providerName: provider.name,
      model: provider.model,
      observedIssues,
      telemetrySummary,
      fallbackSummary,
      degradedReason: "GEMINI_API_KEY is not configured; showing deterministic telemetry analysis.",
    });
  }

  const quota = await checkUserAIQuota(userId);
  if (!quota.allowed) {
    return buildDeterministicFallbackAnalysis({
      providerName: provider.name,
      model: provider.model,
      observedIssues,
      telemetrySummary,
      fallbackSummary,
      degradedReason: `Daily AI usage limit reached (${quota.usedLast24h}/${quota.limit}); showing deterministic telemetry analysis.`,
    });
  }

  try {
    const aiResult: AIWebsiteAnalysis = await provider.analyzeWebsiteRun({
      targetUrl,
      instructions,
      viewport,
      depth,
      passedSteps,
      failedSteps,
      stepSummaries,
      domSnapshot,
      telemetrySummary,
      observedIssues,
      screenshots,
    });

    // Zero-fake-data guard: never accept AI-fabricated issues when Playwright found 0 real issues
    const analysisByIndex = new Map(aiResult.issueAnalyses.map((item) => [item.issueIndex, item]));

    const enrichedIssues = observedIssues.map((rawIssue, idx) => {
      const enriched = analysisByIndex.get(idx);
      if (!enriched) return rawIssue;
      return {
        ...rawIssue,
        category: enriched.category,
        severity: enriched.severity,
        title: enriched.title,
        explanation: enriched.explanation,
        reproductionSteps: enriched.reproductionSteps,
        suggestedFix: enriched.suggestedFix,
      };
    });

    return {
      executiveSummary: aiResult.executiveSummary,
      enrichedIssues,
      storedAnalysis: {
        provider: provider.name,
        model: provider.model,
        source: "ai",
        overallAssessment: aiResult.overallAssessment,
        recommendations: aiResult.recommendations,
        analyzedAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    return buildDeterministicFallbackAnalysis({
      providerName: provider.name,
      model: provider.model,
      observedIssues,
      telemetrySummary,
      fallbackSummary,
      degradedReason:
        err instanceof Error
          ? `AI analysis fallback (${err.message})`
          : "AI analysis unavailable; showing deterministic telemetry analysis.",
    });
  }
}

function buildDeterministicFallbackAnalysis(params: {
  providerName: string;
  model: string;
  observedIssues: RawDetectedIssuePayload[];
  telemetrySummary: TelemetrySummary;
  fallbackSummary: string;
  degradedReason: string;
}): {
  executiveSummary: string;
  enrichedIssues: RawDetectedIssuePayload[];
  storedAnalysis: StoredAIAnalysis;
} {
  const {
    providerName,
    model,
    observedIssues,
    telemetrySummary,
    fallbackSummary,
    degradedReason,
  } = params;

  const recommendations: AIRecommendation[] = [];
  if (telemetrySummary.pageErrors > 0 || telemetrySummary.consoleErrors > 0) {
    recommendations.push({
      priority: "HIGH",
      area: "Runtime Stability",
      recommendation: "Resolve client-side JavaScript exceptions and console errors.",
      rationale: `Observed ${telemetrySummary.pageErrors} uncaught page exception(s) and ${telemetrySummary.consoleErrors} console error(s).`,
    });
  }
  if (telemetrySummary.httpErrors > 0 || telemetrySummary.failedRequests > 0) {
    recommendations.push({
      priority: "HIGH",
      area: "Network & APIs",
      recommendation: "Investigate failing HTTP endpoints and aborted/failed network requests.",
      rationale: `Observed ${telemetrySummary.httpErrors} HTTP >=400 response(s) and ${telemetrySummary.failedRequests} failed network request(s).`,
    });
  }
  if (telemetrySummary.brokenLinks > 0) {
    recommendations.push({
      priority: "MEDIUM",
      area: "Navigation",
      recommendation: "Fix broken anchor links pointing to missing or error routes.",
      rationale: `${telemetrySummary.brokenLinks} of ${telemetrySummary.linksChecked} checked link(s) failed.`,
    });
  }

  return {
    executiveSummary: fallbackSummary,
    enrichedIssues: observedIssues,
    storedAnalysis: {
      provider: providerName,
      model,
      source: "fallback",
      overallAssessment: fallbackSummary,
      recommendations,
      degradedReason,
      analyzedAt: new Date().toISOString(),
    },
  };
}
