import { getAIProvider } from "./index";
import { checkUserAIQuota } from "./limits";
import { buildFallbackTestPlan, validateAndSanitizeTestPlan } from "./plan-validator";
import type { AIWebsiteAnalysis } from "./schemas";
import type { ScreenshotAttachment } from "./types";
import { extractQualityFindings } from "@/lib/quality-findings";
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

export function formatProviderErrorMessage(
  stage: "planning" | "analysis",
  err: unknown
): string {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  const stageLabel = stage === "planning" ? "AI planning" : "AI analysis";

  if (/403|PERMISSION_DENIED/i.test(raw) && /free tier is not available|project-unavailable/i.test(raw)) {
    return `${stageLabel} fallback (HTTP 403 PERMISSION_DENIED): Gemini free tier is unavailable for the configured Google Cloud project; deterministic fallback was used.`;
  }
  if (/429|RESOURCE_EXHAUSTED|rate limit|quota/i.test(raw)) {
    return `${stageLabel} fallback (HTTP 429 RESOURCE_EXHAUSTED): Gemini API rate limit or quota reached; deterministic fallback was used.`;
  }
  if (/503|UNAVAILABLE|high demand|overloaded/i.test(raw)) {
    return `${stageLabel} fallback (HTTP 503 UNAVAILABLE): Gemini service is temporarily experiencing high demand; deterministic fallback was used.`;
  }
  if (/401|API_KEY_INVALID|UNAUTHENTICATED/i.test(raw)) {
    return `${stageLabel} fallback (HTTP 401): Gemini API authentication failed; deterministic fallback was used.`;
  }
  if (/timed out|timeout|ETIMEDOUT/i.test(raw)) {
    return `${stageLabel} fallback (timeout): Gemini API request timed out; deterministic fallback was used.`;
  }

  const sanitized = raw
    .replace(/key=[A-Za-z0-9_-]+/gi, "key=[REDACTED]")
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 220);

  return sanitized
    ? `${stageLabel} fallback: ${sanitized}`
    : `${stageLabel} unavailable; deterministic fallback was used.`;
}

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
  const startMs = Date.now();
  const provider = getAIProvider();
  const { userId, targetUrl, instructions, viewport, depth, maxSteps, domSnapshot } = params;

  if (!provider.isConfigured()) {
    console.info(`[ai:plan] Provider ${provider.name} not configured; using deterministic fallback`);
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
    console.warn(
      `[ai:plan] Daily AI quota reached (${quota.usedLast24h}/${quota.limit}) for user=${userId}; using deterministic fallback`
    );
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
    console.info(
      `[ai:plan] Generating plan via ${provider.name} (${provider.model}) for ${targetUrl} (links=${domSnapshot.links.length}, buttons=${domSnapshot.buttons.length}, inputs=${domSnapshot.inputs.length})`
    );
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

    console.info(
      `[ai:plan] Completed in ${Date.now() - startMs}ms (source=${validated.valid ? "ai" : "fallback"}, steps=${validated.steps.length})`
    );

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
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[ai:plan] Failed after ${Date.now() - startMs}ms; falling back to deterministic plan: ${message}`);
    const fallback = buildFallbackTestPlan({ domSnapshot, depth, maxSteps, instructions });
    return {
      plannedSteps: fallback.steps,
      storedPlan: {
        provider: provider.name,
        model: provider.model,
        source: "fallback",
        objective: fallback.objective,
        steps: fallback.steps,
        degradedReason: formatProviderErrorMessage("planning", err),
        plannedAt: new Date().toISOString(),
      },
    };
  }
}

export function sanitizeExecutiveSummary(params: {
  rawSummary: string;
  targetUrl: string;
  telemetrySummary: TelemetrySummary;
  issuesCount: number;
  passedSteps: number;
  failedSteps: number;
  skippedSteps?: number;
}): string {
  const {
    rawSummary,
    targetUrl,
    telemetrySummary,
    issuesCount,
    passedSteps,
    failedSteps,
    skippedSteps = 0,
  } = params;
  const qualityFindings = extractQualityFindings(telemetrySummary, targetUrl);
  const hasFindings = issuesCount > 0 || qualityFindings.length > 0;

  let summary = rawSummary
    .replace(/\b(Nevertheless|Furthermore|It is important to note(?: that)?),?\s*/gi, "")
    .trim();

  if (failedSteps > 0 || skippedSteps > 0) {
    summary = summary.replace(/\ball steps passed\b/gi, `${passedSteps} step(s) passed`);
  }

  if (hasFindings) {
    const seoCount = qualityFindings.filter((f) => f.category === "SEO").length;
    const functionalReplacement =
      issuesCount > 0
        ? `The page loaded with ${issuesCount} issue(s) found`
        : seoCount > 0 && seoCount === qualityFindings.length
          ? `The page works, but ${seoCount} SEO issue${seoCount === 1 ? " was" : "s were"} found`
          : `The page works, but ${qualityFindings.length} quality issue${qualityFindings.length === 1 ? " was" : "s were"} found`;

    summary = summary
      .replace(/(?:The target URL|The website|The page) is fully functional/gi, functionalReplacement)
      .replace(/\bfully functional\b/gi, "working with findings")
      .replace(/\bwithout issues\b/gi, "with quality findings noted")
      .replace(/\bflawless\s+(?=[a-z])/gi, "consistent ")
      .replace(
        /\b(flawless|perfect|no defects or regressions were detected|zero issues|no issues at all)\b/gi,
        (match, _group, offset, fullText) => {
          const prefix = fullText.slice(0, offset);
          const atSentenceStart = offset === 0 || /[.!?]\s+$/.test(prefix);
          return atSentenceStart ? "Completed with findings" : "completed with findings";
        }
      );
    if (
      issuesCount === 0 &&
      qualityFindings.length > 0 &&
      !/quality finding|SEO|accessibility|performance|responsive/i.test(summary)
    ) {
      summary = `${summary} ${qualityFindings.length} quality finding(s) were recorded.`;
    }
  }

  return summary;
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

    const skippedSteps = stepSummaries.filter((s) => s.includes("-> SKIPPED")).length;
    const executiveSummary = sanitizeExecutiveSummary({
      rawSummary: aiResult.executiveSummary,
      targetUrl,
      telemetrySummary,
      issuesCount: enrichedIssues.length,
      passedSteps,
      failedSteps,
      skippedSteps,
    });

    return {
      executiveSummary,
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
      degradedReason: formatProviderErrorMessage("analysis", err),
    });
  }
}

export function buildDeterministicFallbackAnalysis(params: {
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

  const metrics = telemetrySummary.auditMetrics;
  if (metrics) {
    const failedViewports = (metrics.responsiveChecks ?? []).filter((vp) => !vp.passed);
    if (failedViewports.length > 0) {
      recommendations.push({
        priority: "HIGH",
        area: "Responsiveness",
        recommendation: "Fix horizontal overflow or broken images on failing responsive viewports.",
        rationale: `Failing viewports: ${failedViewports
          .map(
            (vp) =>
              `${vp.preset} (${vp.width}x${vp.height}: overflow=${vp.horizontalOverflowPx}px, brokenImgs=${vp.brokenImagesCount})`
          )
          .join("; ")}.`,
      });
    } else if (metrics.horizontalOverflowPx > 0 || (metrics.brokenImagesCount ?? 0) > 0) {
      recommendations.push({
        priority: "MEDIUM",
        area: "Responsiveness",
        recommendation: "Resolve horizontal viewport overflow or broken visible images.",
        rationale: `Observed ${metrics.horizontalOverflowPx}px horizontal overflow and ${metrics.brokenImagesCount ?? 0} broken image(s).`,
      });
    }

    const a11yGaps: string[] = [];
    if (metrics.imagesMissingAlt > 0) {
      a11yGaps.push(`${metrics.imagesMissingAlt}/${metrics.totalImages} image(s) missing alt text`);
    }
    if (metrics.unlabeledButtons > 0) {
      a11yGaps.push(`${metrics.unlabeledButtons} unlabeled button(s)`);
    }
    if ((metrics.unlabeledInputs ?? 0) > 0) {
      a11yGaps.push(`${metrics.unlabeledInputs} unlabeled form input(s)`);
    }
    if (!metrics.htmlLang) {
      a11yGaps.push("missing <html lang> attribute");
    }
    if (a11yGaps.length > 0) {
      recommendations.push({
        priority: "MEDIUM",
        area: "Accessibility (Automated)",
        recommendation: "Add missing alt attributes, accessible labels, and document language metadata.",
        rationale: `Automated checks detected: ${a11yGaps.join(", ")}.`,
      });
    }

    const seoGaps: string[] = [];
    if (!metrics.hasMetaDescription) seoGaps.push("missing meta description");
    if (!metrics.hasCanonical) seoGaps.push("missing canonical link");
    if (metrics.headingOrderValid === false) seoGaps.push("skipped heading hierarchy levels");
    if (metrics.h1Count === 0) seoGaps.push("no visible H1 heading");
    if (seoGaps.length > 0) {
      recommendations.push({
        priority: "LOW",
        area: "SEO Metadata",
        recommendation: "Complete core SEO metadata and maintain sequential heading levels.",
        rationale: `Observed: ${seoGaps.join(", ")}.`,
      });
    }

    const perfGaps: string[] = [];
    if (typeof metrics.lcpMs === "number" && metrics.lcpMs > 2500) {
      perfGaps.push(`LCP ${metrics.lcpMs}ms (>2500ms threshold)`);
    }
    if (typeof metrics.clsScore === "number" && metrics.clsScore > 0.1) {
      perfGaps.push(`CLS ${metrics.clsScore} (>0.10 threshold)`);
    }
    if (perfGaps.length > 0) {
      recommendations.push({
        priority: "MEDIUM",
        area: "Performance (Web Vitals)",
        recommendation: "Optimize largest hero rendering and reserve layout space to improve Web Vitals.",
        rationale: `Measured ${perfGaps.join(" and ")}.`,
      });
    }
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
