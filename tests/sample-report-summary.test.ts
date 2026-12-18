import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extractQualityFindings } from "../src/lib/quality-findings";
import { buildSampleReportExecutiveSummary } from "../src/lib/sample-report-summary";
import type { TelemetrySummary } from "../src/types/testing";

describe("buildSampleReportExecutiveSummary", () => {
  it("builds exact deterministic summary for Example.com with 3 SEO findings", () => {
    const telemetry: TelemetrySummary = {
      consoleErrors: 0,
      consoleWarnings: 0,
      pageErrors: 0,
      failedRequests: 0,
      httpErrors: 0,
      brokenLinks: 0,
      linksChecked: 1,
      loadTimeMs: 920,
      auditMetrics: {
        titleLength: 14,
        hasMetaDescription: false,
        hasCanonical: false,
        h1Count: 0,
        htmlLang: "en",
        totalImages: 0,
        imagesMissingAlt: 0,
        unlabeledButtons: 0,
        hasViewportMeta: true,
        horizontalOverflowPx: 0,
        viewportWidth: 1440,
        responsiveChecks: [
          { preset: "DESKTOP", width: 1440, height: 900, horizontalOverflowPx: 0, brokenImagesCount: 0, passed: true },
          { preset: "TABLET", width: 768, height: 1024, horizontalOverflowPx: 0, brokenImagesCount: 0, passed: true },
          { preset: "MOBILE", width: 390, height: 844, horizontalOverflowPx: 0, brokenImagesCount: 0, passed: true },
        ],
      },
    };

    const qualityFindings = extractQualityFindings(telemetry, "https://example.com/");
    const summary = buildSampleReportExecutiveSummary({
      passedSteps: 4,
      failedSteps: 0,
      runtimeErrorsCount: 0,
      assertionIssuesCount: 0,
      qualityFindings,
      telemetry,
    });

    assert.equal(
      summary,
      "4 test steps passed, no runtime errors were found, but 3 SEO issues were identified: missing meta description, canonical link, and H1 heading. Desktop, tablet, and mobile viewports rendered with zero horizontal overflow."
    );
    assert.equal(/All tests passed successfully/i.test(summary), false);
    assert.equal(/fully functional|flawless|without issues/i.test(summary), false);
  });

  it("reports clean summary only when zero runtime errors and zero quality findings exist", () => {
    const summary = buildSampleReportExecutiveSummary({
      passedSteps: 5,
      failedSteps: 0,
      runtimeErrorsCount: 0,
      assertionIssuesCount: 0,
      qualityFindings: [],
      telemetry: null,
    });

    assert.equal(summary, "5 test steps passed with no runtime errors or quality findings detected.");
  });
});
