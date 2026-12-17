import type { SerializedTestRun } from "@/lib/run-serializer";
import { isBrowserRuntimeCategory } from "@/lib/issue-classification";
import { extractQualityFindings } from "@/lib/quality-findings";
import type { TelemetrySummary } from "@/types/testing";

export function formatLinkAuditLabel(
  telemetry: TelemetrySummary | null | undefined,
  compact = false
): string {
  if (!telemetry || telemetry.linksChecked === 0) {
    const discovered = telemetry?.linksDiscovered ?? 0;
    const skipped = telemetry?.linksSkipped ?? 0;
    return compact
      ? `Not checked (${discovered} disc., ${skipped} skip.)`
      : `Not checked (${discovered} discovered, ${skipped} skipped)`;
  }
  const discovered = telemetry.linksDiscovered ?? telemetry.linksChecked;
  const skipped = telemetry.linksSkipped ?? 0;
  return compact
    ? `${telemetry.brokenLinks} / ${telemetry.linksChecked}`
    : `${telemetry.brokenLinks} broken / ${telemetry.linksChecked} checked (${discovered} discovered, ${skipped} skipped)`;
}

export function detectInstructionUrlMismatch(
  targetUrl: string,
  instructions?: string | null
): string | null {
  if (!instructions) return null;
  let targetHost: string;
  try {
    targetHost = new URL(targetUrl).hostname.toLowerCase();
  } catch {
    return null;
  }

  const urlsInInstructions = instructions.match(/https?:\/\/[^\s"'<>)]+/gi) ?? [];
  for (const raw of urlsInInstructions) {
    try {
      const mentionedHost = new URL(raw).hostname.toLowerCase();
      if (mentionedHost && mentionedHost !== targetHost) {
        return `Instructions referenced ${mentionedHost}, while the actual audited target URL was ${targetUrl}.`;
      }
    } catch {
      // Ignore malformed URLs inside free-form instructions
    }
  }
  return null;
}

export function formatAIProviderLabel(run: SerializedTestRun): string {
  const analysisSource = run.aiAnalysis?.source;
  const planSource = run.aiPlan?.source;
  const provider = run.aiProvider ?? run.aiAnalysis?.provider ?? run.aiPlan?.provider;
  const model = run.aiModel ?? run.aiAnalysis?.model ?? run.aiPlan?.model;

  if (analysisSource === "ai") {
    return `${provider ?? "AI"}${model ? ` (${model})` : ""} — live AI`;
  }
  if (analysisSource === "fallback" || planSource === "fallback") {
    return `deterministic fallback${provider ? ` (${provider} unavailable)` : ""}`;
  }
  if (provider) {
    return `${provider}${model ? ` (${model})` : ""}`;
  }
  return "N/A";
}

export function generateMarkdownReport(run: SerializedTestRun): string {
  const lines: string[] = [];

  lines.push(`# SitePilot AI — Test Report`);
  lines.push("");
  lines.push(`- **Target URL:** ${run.targetUrl}`);
  lines.push(`- **Domain:** ${run.domain}`);
  lines.push(`- **Status:** ${run.status}`);
  lines.push(`- **Health Score:** ${run.healthScore !== null ? `${run.healthScore}/100` : "N/A"}`);
  lines.push(`- **Viewport / Depth:** ${run.viewport} / ${run.depth}`);
  lines.push(`- **Duration:** ${run.durationMs !== null ? `${(run.durationMs / 1000).toFixed(2)}s` : "N/A"}`);
  lines.push(`- **AI Provider:** ${formatAIProviderLabel(run)}`);
  lines.push(`- **Created:** ${run.createdAt}`);
  if (run.completedAt) {
    lines.push(`- **Completed:** ${run.completedAt}`);
  }
  if (run.instructions) {
    lines.push(`- **Instructions:** ${run.instructions}`);
    const urlMismatch = detectInstructionUrlMismatch(run.targetUrl, run.instructions);
    if (urlMismatch) {
      lines.push(`- **Target URL Notice:** ${urlMismatch}`);
    }
  }
  lines.push("");

  if (run.executiveSummary || run.aiAnalysis) {
    lines.push("## Executive Summary");
    lines.push("");
    if (run.executiveSummary) {
      lines.push(run.executiveSummary);
      lines.push("");
    }
    if (run.aiAnalysis?.overallAssessment && run.aiAnalysis.overallAssessment !== run.executiveSummary) {
      lines.push(run.aiAnalysis.overallAssessment);
      lines.push("");
    }
    if (run.aiAnalysis?.degradedReason) {
      lines.push(`> **Note:** ${run.aiAnalysis.degradedReason}`);
      lines.push("");
    }
  }

  if (run.telemetrySummary) {
    const t = run.telemetrySummary;
    lines.push("## Browser Telemetry");
    lines.push("");
    lines.push("| Metric | Count / Value |");
    lines.push("| :--- | :--- |");
    lines.push(`| Console Errors | ${t.consoleErrors} |`);
    lines.push(`| Console Warnings | ${t.consoleWarnings} |`);
    lines.push(`| Uncaught Page Exceptions | ${t.pageErrors} |`);
    lines.push(`| Failed Network Requests | ${t.failedRequests} |`);
    lines.push(`| HTTP >= 400 Responses | ${t.httpErrors} |`);
    lines.push(`| Broken Links | ${formatLinkAuditLabel(t)} |`);
    lines.push(`| Initial Load Time | ${t.loadTimeMs !== null ? `${t.loadTimeMs}ms` : "N/A"} |`);
    if (t.auditCoverage) {
      lines.push(
        `| Check Coverage | ${t.auditCoverage.passedChecks} passed, ${t.auditCoverage.failedChecks} failed, ${t.auditCoverage.skippedChecks} skipped, ${t.auditCoverage.unavailableChecks} unavailable, ${t.auditCoverage.notApplicableChecks ?? 0} N/A |`
      );
    }
    if (t.auditMetrics) {
      const m = t.auditMetrics;
      lines.push(
        `| SEO Metadata | Title: ${m.titleLength} chars, Meta Description: ${m.hasMetaDescription ? "Present" : "Missing"}, H1 Count: ${m.h1Count}, Heading Order: ${m.h1Count === 0 ? "Missing H1" : m.headingOrderValid === false ? "Skipped levels" : "Valid"}, Canonical: ${m.hasCanonical ? "Present" : "Missing"}, Robots: ${m.robotsMeta ?? "None"}, JSON-LD: ${m.structuredDataCount ?? 0} |`
      );
      lines.push(
        `| Accessibility Basics (Automated — not full WCAG) | Lang: ${m.htmlLang ?? "Missing"}, Main Landmark: ${m.hasMainLandmark ? "Present" : "Missing"}, Images Missing Alt: ${m.imagesMissingAlt}/${m.totalImages}, Unlabeled Buttons: ${m.unlabeledButtons}, Unlabeled Inputs: ${m.unlabeledInputs ?? 0}, Focusable Elements: ${m.focusableInteractiveCount ?? 0} |`
      );
      lines.push(
        `| Responsiveness | Viewport: ${m.viewportWidth}px, Viewport Meta: ${m.hasViewportMeta ? "Present" : "Missing"}, Horizontal Overflow: ${m.horizontalOverflowPx}px, Broken Images: ${m.brokenImagesCount ?? 0}${
          m.responsiveChecks && m.responsiveChecks.length > 0
            ? ` | Multi-Viewport: ${m.responsiveChecks
                .map((r) => `${r.preset}(${r.passed ? "PASS" : `overflow=${r.horizontalOverflowPx}px,brokenImg=${r.brokenImagesCount}`})`)
                .join(", ")}`
            : ""
        } |`
      );
      lines.push(
        `| Performance Timing | DOM Content Loaded: ${m.domContentLoadedMs !== null ? `${m.domContentLoadedMs}ms` : "N/A"}, Transfer: ${m.transferSizeKb !== null ? `${m.transferSizeKb}KB` : "N/A"}, LCP: ${m.lcpMs != null ? `${m.lcpMs}ms` : "N/A"}, CLS: ${m.clsScore != null ? m.clsScore : "N/A"} |`
      );
    }
    lines.push("");
  }

  if (run.aiAnalysis && run.aiAnalysis.recommendations.length > 0) {
    lines.push("## AI Recommendations");
    lines.push("");
    for (const rec of run.aiAnalysis.recommendations) {
      lines.push(`- **[${rec.priority}] ${rec.area}:** ${rec.recommendation}`);
      lines.push(`  - *Rationale:* ${rec.rationale}`);
    }
    lines.push("");
  }

  const qualityFindings = extractQualityFindings(run.telemetrySummary, run.targetUrl);
  const runtimeErrors = run.issues.filter((i) => isBrowserRuntimeCategory(i.category));
  const failedAssertions = run.issues.filter((i) => !isBrowserRuntimeCategory(i.category));
  const totalDetected = run.issues.length + qualityFindings.length;

  const assertionClause =
    failedAssertions.length > 0
      ? `, ${failedAssertions.length} failed assertions/interactions`
      : "";

  lines.push(
    `## Verified Issues (${totalDetected} total — ${runtimeErrors.length} browser/runtime${assertionClause}, ${qualityFindings.length} quality findings)`
  );
  lines.push("");
  if (totalDetected === 0) {
    lines.push(
      "No real browser errors, failed network requests, broken links, or website quality issues were detected."
    );
    lines.push("");
  } else {
    if (run.issues.length > 0) {
      lines.push(
        `### Browser & Runtime Errors / Failed Assertions (${runtimeErrors.length} runtime, ${failedAssertions.length} assertion/interaction)`
      );
      lines.push("");
      run.issues.forEach((issue, index) => {
        lines.push(`#### ${index + 1}. [${issue.severity}] ${issue.title}`);
        lines.push("");
        lines.push(`- **Category:** \`${issue.category}\``);
        lines.push(`- **Page URL:** ${issue.evidence.pageUrl}`);
        if (issue.evidence.requestUrl) {
          lines.push(`- **Request URL:** ${issue.evidence.requestUrl}`);
        }
        if (issue.evidence.httpStatus) {
          lines.push(`- **HTTP Status:** ${issue.evidence.httpStatus}`);
        }
        if (issue.evidence.selector) {
          lines.push(`- **Selector:** \`${issue.evidence.selector}\``);
        }
        if (issue.evidence.screenshotPath) {
          lines.push(`- **Screenshot Artifact:** \`${issue.evidence.screenshotPath}\``);
        }
        lines.push("");
        lines.push(`**Explanation:** ${issue.explanation}`);
        lines.push("");
        if (issue.reproductionSteps.length > 0) {
          lines.push("**Reproduction Steps:**");
          issue.reproductionSteps.forEach((step, idx) => {
            lines.push(`${idx + 1}. ${step}`);
          });
          lines.push("");
        }
        lines.push(`**Suggested Developer Fix:** ${issue.suggestedFix}`);
        lines.push("");
        if (issue.evidence.consoleMessage) {
          lines.push("**Captured Telemetry:**");
          lines.push("```text");
          lines.push(issue.evidence.consoleMessage);
          if (issue.evidence.stackTrace) {
            lines.push(issue.evidence.stackTrace);
          }
          lines.push("```");
          lines.push("");
        }
      });
    }

    if (qualityFindings.length > 0) {
      lines.push(`### Website Quality Findings (${qualityFindings.length})`);
      lines.push("");
      qualityFindings.forEach((finding, index) => {
        lines.push(`#### ${index + 1}. [${finding.severity}] ${finding.title}`);
        lines.push("");
        lines.push(`- **Category:** \`${finding.category}\``);
        lines.push(`- **Actual:** ${finding.actualValue}`);
        lines.push(`- **Expected:** ${finding.expectedValue}`);
        lines.push(`- **Evidence:** ${finding.evidence}`);
        lines.push(`- **Suggested Fix:** ${finding.suggestedFix}`);
        lines.push("");
      });
    }
  }

  lines.push(`## Execution Steps (${run.steps.length})`);
  lines.push("");
  if (run.steps.length > 0) {
    lines.push("| # | Action | Description | Status | Duration | Screenshot |");
    lines.push("| :--- | :--- | :--- | :--- | :--- | :--- |");
    for (const step of run.steps) {
      const desc = step.description.replace(/\|/g, "\\|");
      const dur = step.durationMs !== null ? `${step.durationMs}ms` : "—";
      const shot = step.screenshotPath ? `\`${step.screenshotPath}\`` : "—";
      lines.push(`| ${step.stepNumber} | ${step.actionType} | ${desc} | ${step.status} | ${dur} | ${shot} |`);
    }
    lines.push("");
  }

  return lines.join("\n");
}
