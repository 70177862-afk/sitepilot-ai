import type { IssueSeverity, PageAuditMetrics } from "@/types/testing";

export function computeHealthScore(params: {
  passedSteps: number;
  failedSteps: number;
  issues: Array<{ severity: IssueSeverity }>;
  skippedFlows?: number;
  failedFlows?: number;
  uncheckedDiscoveredLinks?: boolean;
  auditMetrics?: PageAuditMetrics;
}): number {
  const {
    passedSteps,
    failedSteps,
    issues,
    skippedFlows = 0,
    failedFlows = 0,
    uncheckedDiscoveredLinks = false,
    auditMetrics,
  } = params;

  const hasOverflow = Boolean(auditMetrics && auditMetrics.horizontalOverflowPx > 4);
  const hasMissingAlt = Boolean(auditMetrics && auditMetrics.imagesMissingAlt > 0);
  const hasBrokenImages = Boolean(auditMetrics && (auditMetrics.brokenImagesCount ?? 0) > 0);
  const responsiveFailures =
    auditMetrics?.responsiveChecks?.filter((check) => !check.passed).length ?? 0;

  const missingMetaDesc = Boolean(auditMetrics && !auditMetrics.hasMetaDescription);
  const missingCanonical = Boolean(auditMetrics && !auditMetrics.hasCanonical);
  const missingH1 = Boolean(auditMetrics && auditMetrics.h1Count === 0);
  const invalidHeadingOrder = Boolean(auditMetrics && auditMetrics.headingOrderValid === false);
  const missingHtmlLang = Boolean(auditMetrics && !auditMetrics.htmlLang);
  const hasUnlabeledControls = Boolean(
    auditMetrics && (auditMetrics.unlabeledButtons > 0 || (auditMetrics.unlabeledInputs ?? 0) > 0)
  );
  const slowLcp = Boolean(
    auditMetrics && typeof auditMetrics.lcpMs === "number" && auditMetrics.lcpMs > 2500
  );
  const highCls = Boolean(
    auditMetrics && typeof auditMetrics.clsScore === "number" && auditMetrics.clsScore > 0.1
  );

  if (
    issues.length === 0 &&
    failedSteps === 0 &&
    skippedFlows === 0 &&
    failedFlows === 0 &&
    !uncheckedDiscoveredLinks &&
    !hasOverflow &&
    !hasMissingAlt &&
    !hasBrokenImages &&
    responsiveFailures === 0 &&
    !missingMetaDesc &&
    !missingCanonical &&
    !missingH1 &&
    !invalidHeadingOrder &&
    !missingHtmlLang &&
    !hasUnlabeledControls &&
    !slowLcp &&
    !highCls
  ) {
    return 100;
  }

  let penalty = 0;
  for (const issue of issues) {
    switch (issue.severity) {
      case "CRITICAL":
        penalty += 25;
        break;
      case "HIGH":
        penalty += 15;
        break;
      case "MEDIUM":
        penalty += 8;
        break;
      case "LOW":
        penalty += 3;
        break;
    }
  }

  const total = passedSteps + failedSteps;
  if (total > 0 && failedSteps > 0) {
    penalty += Math.round((failedSteps / total) * 20);
  }

  penalty += skippedFlows * 12;
  penalty += failedFlows * 15;
  if (uncheckedDiscoveredLinks) penalty += 5;
  if (hasOverflow) penalty += 5;
  if (hasMissingAlt) penalty += 4;
  if (hasBrokenImages) penalty += 4;
  if (responsiveFailures > 0) penalty += responsiveFailures * 4;
  if (missingMetaDesc) penalty += 2;
  if (missingCanonical) penalty += 2;
  if (missingH1) penalty += 4;
  if (invalidHeadingOrder) penalty += 2;
  if (missingHtmlLang) penalty += 2;
  if (hasUnlabeledControls) penalty += 4;
  if (slowLcp && auditMetrics?.lcpMs) penalty += auditMetrics.lcpMs > 4000 ? 8 : 4;
  if (highCls && typeof auditMetrics?.clsScore === "number") {
    penalty += auditMetrics.clsScore > 0.25 ? 8 : 4;
  }

  return Math.max(0, Math.min(100, 100 - penalty));
}
