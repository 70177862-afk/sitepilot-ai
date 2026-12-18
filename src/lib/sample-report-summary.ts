import type { QualityFinding } from "@/lib/quality-findings";
import type { TelemetrySummary } from "@/types/testing";

function formatFindingLabel(finding: QualityFinding): string {
  switch (finding.id) {
    case "seo-meta-description":
      return "missing meta description";
    case "seo-canonical":
      return "missing canonical link";
    case "seo-headings":
      return finding.title.toLowerCase().includes("h1")
        ? "missing H1 heading"
        : "non-sequential heading hierarchy";
    case "seo-h1":
    case "seo-missing-h1":
      return "missing H1 heading";
    case "seo-heading-order":
      return "skipped heading levels";
    default:
      return finding.title.toLowerCase();
  }
}

function joinNaturalList(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;

  const allMissing = items.every((item) => item.startsWith("missing "));
  const normalized = allMissing
    ? [items[0], ...items.slice(1).map((item) => item.replace(/^missing\s+/, ""))]
    : items;

  return `${normalized.slice(0, -1).join(", ")}, and ${normalized[normalized.length - 1]}`;
}

function getFindingsLabel(qualityFindings: QualityFinding[]): string {
  const count = qualityFindings.length;
  const categories = new Set(qualityFindings.map((f) => f.category));
  if (categories.size === 1) {
    const onlyCategory = qualityFindings[0].category;
    const categoryText =
      onlyCategory === "SEO"
        ? "SEO"
        : onlyCategory.charAt(0) + onlyCategory.slice(1).toLowerCase();
    return `${count} ${categoryText} issue${count === 1 ? "" : "s"}`;
  }
  return `${count} quality finding${count === 1 ? "" : "s"}`;
}

export function buildSampleReportExecutiveSummary(params: {
  passedSteps: number;
  failedSteps: number;
  runtimeErrorsCount: number;
  assertionIssuesCount: number;
  qualityFindings: QualityFinding[];
  telemetry?: TelemetrySummary | null;
}): string {
  const {
    passedSteps,
    failedSteps,
    runtimeErrorsCount,
    assertionIssuesCount,
    qualityFindings,
    telemetry,
  } = params;

  const stepPart =
    failedSteps > 0
      ? `${passedSteps} test step${passedSteps === 1 ? "" : "s"} passed and ${failedSteps} step${failedSteps === 1 ? "" : "s"} failed`
      : `${passedSteps} test step${passedSteps === 1 ? "" : "s"} passed`;

  const runtimePart =
    runtimeErrorsCount === 0
      ? "no runtime errors were found"
      : `${runtimeErrorsCount} runtime error${runtimeErrorsCount === 1 ? " was" : "s were"} found`;

  const totalFindings = qualityFindings.length;
  let primarySentence: string;

  if (totalFindings > 0) {
    const labels = qualityFindings.slice(0, 4).map(formatFindingLabel);
    const listText = joinNaturalList(labels);
    const suffix = totalFindings > 4 ? `, plus ${totalFindings - 4} more` : "";
    primarySentence = `${stepPart}, ${runtimePart}, but ${getFindingsLabel(qualityFindings)} were identified: ${listText}${suffix}.`;
  } else if (assertionIssuesCount > 0 || failedSteps > 0 || runtimeErrorsCount > 0) {
    const assertionPart =
      assertionIssuesCount > 0
        ? `, and ${assertionIssuesCount} failed assertion${assertionIssuesCount === 1 ? "" : "s"} were recorded`
        : "";
    primarySentence = `${stepPart}, ${runtimePart}${assertionPart}.`;
  } else {
    primarySentence = `${stepPart} with no runtime errors or quality findings detected.`;
  }

  const responsiveChecks = telemetry?.auditMetrics?.responsiveChecks ?? [];
  if (responsiveChecks.length > 0 && responsiveChecks.every((vp) => vp.passed)) {
    return `${primarySentence} Desktop, tablet, and mobile viewports rendered with zero horizontal overflow.`;
  }

  return primarySentence;
}
