import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildAnalyticsFromRecords } from "../src/lib/analytics";
import { formatUtcTimestamp } from "../src/lib/date-format";
import { extractQualityFindings } from "../src/lib/quality-findings";
import { generateJsonReport } from "../src/lib/export/json";
import {
  detectInstructionUrlMismatch,
  generateMarkdownReport,
  formatAIProviderLabel,
  formatLinkAuditLabel,
} from "../src/lib/export/markdown";
import { generatePdfReport } from "../src/lib/export/pdf";
import type { SerializedTestRun } from "../src/lib/run-serializer";
import { buildRunsWhereClause, parseRunFilters } from "../src/lib/runs-query";

const SAMPLE_RUN: SerializedTestRun = {
  id: "00000000-0000-4000-8000-000000000099",
  targetUrl: "https://example.com/pricing",
  domain: "example.com",
  instructions: "Check pricing page links and console health",
  viewport: "DESKTOP",
  depth: "STANDARD",
  maxSteps: 10,
  status: "COMPLETED",
  currentStage: "REPORT",
  healthScore: 72,
  executiveSummary: "Detected 1 broken link on https://example.com/pricing.",
  errorMessage: null,
  aiProvider: "gemini",
  aiModel: "gemini-2.5-flash",
  aiPlan: {
    provider: "gemini",
    model: "gemini-2.5-flash",
    source: "ai",
    objective: "Verify links on pricing page",
    steps: [{ stepNumber: 3, actionType: "CHECK_LINKS", description: "Check visible links" }],
    plannedAt: "2026-12-12T10:00:01.000Z",
  },
  aiAnalysis: {
    provider: "gemini",
    model: "gemini-2.5-flash",
    source: "ai",
    overallAssessment: "One anchor link returns 404.",
    recommendations: [
      {
        priority: "HIGH",
        area: "Navigation",
        recommendation: "Fix /old-plans link target",
        rationale: "Returned HTTP 404 during Playwright verification.",
      },
    ],
    analyzedAt: "2026-12-12T10:00:05.000Z",
  },
  telemetrySummary: {
    consoleErrors: 0,
    consoleWarnings: 1,
    pageErrors: 0,
    failedRequests: 0,
    httpErrors: 1,
    brokenLinks: 1,
    linksChecked: 4,
    loadTimeMs: 240,
  },
  startedAt: "2026-12-12T10:00:00.000Z",
  completedAt: "2026-12-12T10:00:06.000Z",
  lastEventAt: "2026-12-12T10:00:06.000Z",
  durationMs: 6000,
  createdAt: "2026-12-12T10:00:00.000Z",
  updatedAt: "2026-12-12T10:00:06.000Z",
  steps: [
    {
      id: "step-1",
      stepNumber: 1,
      actionType: "NAVIGATE",
      description: "Navigate to https://example.com/pricing",
      selector: null,
      url: "https://example.com/pricing",
      status: "PASSED",
      screenshotPath: "runs/00000000-0000-4000-8000-000000000099/step-1.png",
      errorDetail: null,
      durationMs: 240,
      createdAt: "2026-12-12T10:00:00.500Z",
    },
  ],
  issues: [
    {
      id: "issue-1",
      stepId: "step-1",
      category: "BROKEN_LINK",
      severity: "HIGH",
      title: "Broken link (404): example.com/old-plans",
      explanation: "The link to /old-plans returned HTTP 404.",
      reproductionSteps: ["Navigate to https://example.com/pricing", "Click /old-plans"],
      suggestedFix: "Update the href to /pricing or configure a 301 redirect.",
      evidence: {
        pageUrl: "https://example.com/pricing",
        requestUrl: "https://example.com/old-plans",
        httpStatus: 404,
        selector: 'a[href="/old-plans"]',
        screenshotPath: "runs/00000000-0000-4000-8000-000000000099/issue-1.png",
        observedAt: "2026-12-12T10:00:03.000Z",
      },
      createdAt: "2026-12-12T10:00:05.500Z",
    },
  ],
};

describe("Report exporters (Markdown, JSON, PDF)", () => {
  it("generates complete Markdown report with summary, issues, steps, and recommendations", () => {
    const md = generateMarkdownReport(SAMPLE_RUN);
    assert.ok(md.includes("# SitePilot AI — Test Report"));
    assert.ok(md.includes("https://example.com/pricing"));
    assert.ok(md.includes("Broken link (404): example.com/old-plans"));
    assert.ok(md.includes("Fix /old-plans link target"));
    assert.ok(md.includes("| 1 | NAVIGATE |"));
  });

  it("generates valid JSON report preserving schema and telemetry", () => {
    const raw = generateJsonReport(SAMPLE_RUN);
    const parsed = JSON.parse(raw) as {
      schemaVersion: string;
      run: { id: string; healthScore: number };
      aiStatus: { analysisSource: string; planSource: string };
      issues: Array<{ title: string }>;
      steps: Array<{ stepNumber: number }>;
    };
    assert.equal(parsed.schemaVersion, "1.0");
    assert.equal(parsed.run.id, SAMPLE_RUN.id);
    assert.equal(parsed.run.healthScore, 72);
    assert.equal(parsed.aiStatus.analysisSource, "ai");
    assert.equal(parsed.issues.length, 1);
    assert.equal(parsed.steps.length, 1);

    assert.equal(formatAIProviderLabel(SAMPLE_RUN), "gemini (gemini-2.5-flash) — live AI");
    const fallbackRun: SerializedTestRun = {
      ...SAMPLE_RUN,
      aiPlan: { ...SAMPLE_RUN.aiPlan!, source: "fallback", degradedReason: "Gemini 403" },
      aiAnalysis: { ...SAMPLE_RUN.aiAnalysis!, source: "fallback", degradedReason: "Gemini 403" },
    };
    assert.equal(formatAIProviderLabel(fallbackRun), "deterministic fallback (gemini unavailable)");
    assert.ok(generateMarkdownReport(fallbackRun).includes("deterministic fallback (gemini unavailable)"));

    const zeroLinksRun: SerializedTestRun = {
      ...SAMPLE_RUN,
      telemetrySummary: {
        ...SAMPLE_RUN.telemetrySummary!,
        brokenLinks: 0,
        linksChecked: 0,
        linksDiscovered: 3,
        linksSkipped: 3,
      },
    };
    assert.ok(generateMarkdownReport(zeroLinksRun).includes("Not checked (3 discovered, 3 skipped)"));
    assert.equal(formatLinkAuditLabel(zeroLinksRun.telemetrySummary, true), "Not checked (3 disc., 3 skip.)");
    assert.equal(formatLinkAuditLabel(null, true), "Not checked (0 disc., 0 skip.)");

    // Instruction URL mismatch detection
    const mismatchMsg = detectInstructionUrlMismatch(
      "https://en.wikipedia.org/wiki/Main_Page",
      "Audit https://www.saucedemo.com/ login and checkout"
    );
    assert.ok(mismatchMsg && mismatchMsg.includes("www.saucedemo.com") && mismatchMsg.includes("https://en.wikipedia.org/wiki/Main_Page"));
    assert.equal(
      detectInstructionUrlMismatch("https://en.wikipedia.org/wiki/Main_Page", "Check Wikipedia navigation"),
      null
    );

    // Rich SEO, accessibility, responsive multi-viewport, performance, and coverage export check
    const richRun: SerializedTestRun = {
      ...SAMPLE_RUN,
      telemetrySummary: {
        ...SAMPLE_RUN.telemetrySummary!,
        auditCoverage: {
          passedChecks: 6,
          failedChecks: 0,
          skippedChecks: 1,
          unavailableChecks: 0,
          notApplicableChecks: 1,
        },
        auditMetrics: {
          titleLength: 32,
          hasMetaDescription: true,
          hasCanonical: true,
          robotsMeta: "index, follow",
          structuredDataCount: 1,
          headingOrderValid: true,
          h1Count: 1,
          htmlLang: "en",
          totalImages: 3,
          imagesMissingAlt: 0,
          brokenImagesCount: 0,
          unlabeledButtons: 0,
          unlabeledInputs: 1,
          hasMainLandmark: true,
          focusableInteractiveCount: 12,
          hasViewportMeta: true,
          horizontalOverflowPx: 0,
          viewportWidth: 1440,
          domContentLoadedMs: 180,
          transferSizeKb: 95,
          lcpMs: 420,
          clsScore: 0.01,
          responsiveChecks: [
            { preset: "DESKTOP", width: 1440, height: 900, horizontalOverflowPx: 0, brokenImagesCount: 0, passed: true },
            { preset: "TABLET", width: 768, height: 1024, horizontalOverflowPx: 0, brokenImagesCount: 0, passed: true },
            { preset: "MOBILE", width: 390, height: 844, horizontalOverflowPx: 12, brokenImagesCount: 0, passed: false },
          ],
        },
      },
    };
    const richMd = generateMarkdownReport(richRun);
    assert.ok(richMd.includes("Accessibility Basics (Automated — not full WCAG)"));
    assert.ok(richMd.includes("DESKTOP(PASS), TABLET(PASS), MOBILE(overflow=12px,brokenImg=0)"));
    assert.ok(richMd.includes("1 N/A"));
    assert.ok(richMd.includes("LCP: 420ms"));
  });

  it("surfaces Craigslist-style mobile overflow as a real Website Quality Finding even with 0 runtime errors", () => {
    const craigslistStyleRun: SerializedTestRun = {
      ...SAMPLE_RUN,
      targetUrl: "https://sfbay.craigslist.org/",
      domain: "sfbay.craigslist.org",
      healthScore: 96,
      issues: [],
      telemetrySummary: {
        consoleErrors: 0,
        consoleWarnings: 0,
        pageErrors: 0,
        failedRequests: 0,
        httpErrors: 0,
        brokenLinks: 0,
        linksChecked: 10,
        loadTimeMs: 850,
        auditMetrics: {
          titleLength: 30,
          hasMetaDescription: true,
          hasCanonical: true,
          headingOrderValid: true,
          h1Count: 1,
          htmlLang: "en",
          totalImages: 0,
          imagesMissingAlt: 0,
          brokenImagesCount: 0,
          unlabeledButtons: 0,
          unlabeledInputs: 0,
          hasViewportMeta: true,
          horizontalOverflowPx: 0,
          viewportWidth: 1440,
          domContentLoadedMs: 420,
          transferSizeKb: 42,
          lcpMs: 910,
          clsScore: 0,
          responsiveChecks: [
            { preset: "DESKTOP", width: 1440, height: 900, horizontalOverflowPx: 0, brokenImagesCount: 0, passed: true },
            { preset: "TABLET", width: 768, height: 1024, horizontalOverflowPx: 0, brokenImagesCount: 0, passed: true },
            { preset: "MOBILE", width: 390, height: 844, horizontalOverflowPx: 372, brokenImagesCount: 0, passed: false },
          ],
        },
      },
    };

    const findings = extractQualityFindings(
      craigslistStyleRun.telemetrySummary,
      craigslistStyleRun.targetUrl
    );
    assert.equal(findings.length, 1);
    assert.equal(findings[0].category, "RESPONSIVE");
    assert.equal(findings[0].severity, "HIGH");
    assert.match(findings[0].actualValue, /372px horizontal overflow/);
    assert.match(findings[0].expectedValue, /0px horizontal overflow/);

    const json = JSON.parse(generateJsonReport(craigslistStyleRun));
    assert.equal(json.issueCounts.runtimeIssues, 0);
    assert.equal(json.issueCounts.qualityFindings, 1);
    assert.equal(json.issueCounts.totalDetectedIssues, 1);
    assert.equal(json.qualityFindings[0].category, "RESPONSIVE");

    const md = generateMarkdownReport(craigslistStyleRun);
    assert.ok(md.includes("Verified Issues (1 total — 0 browser/runtime, 1 quality findings)"));
    assert.ok(md.includes("Website Quality Findings (1)"));
    assert.ok(md.includes("372px horizontal overflow"));
  });

  it("separates failed assertions/interactions from browser runtime errors in JSON and Markdown exports", () => {
    const assertionRun: SerializedTestRun = {
      ...SAMPLE_RUN,
      issues: [
        {
          ...SAMPLE_RUN.issues[0],
          id: "assertion-1",
          category: "INTERACTION_FAILURE",
          severity: "MEDIUM",
          title: "Verify document title failed",
        },
      ],
    };
    const json = JSON.parse(generateJsonReport(assertionRun));
    assert.equal(json.issueCounts.runtimeErrors, 0);
    assert.equal(json.issueCounts.failedAssertions, 1);
    const md = generateMarkdownReport(assertionRun);
    assert.ok(md.includes("0 browser/runtime, 1 failed assertions/interactions"));
  });

  it("generates a valid PDF binary starting with %PDF-", async () => {
    // 1x1 transparent PNG buffer for embedding verification
    const tinyPng = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
      "base64"
    );
    const pdfBuffer = await generatePdfReport(SAMPLE_RUN, async () => tinyPng);
    assert.ok(Buffer.isBuffer(pdfBuffer));
    assert.ok(pdfBuffer.length > 500);
    assert.equal(pdfBuffer.subarray(0, 5).toString("ascii"), "%PDF-");

    // Verify clean run (0 issues) with 21 steps still embeds representative step screenshots (including first & last)
    const manySteps = Array.from({ length: 21 }, (_, idx) => ({
      ...SAMPLE_RUN.steps[0],
      id: `step-${idx + 1}`,
      stepNumber: idx + 1,
      description: `Step ${idx + 1}`,
      screenshotPath: `runs/${SAMPLE_RUN.id}/step-${idx + 1}.png`,
    }));
    const cleanRun: SerializedTestRun = {
      ...SAMPLE_RUN,
      healthScore: 100,
      issues: [],
      steps: manySteps,
    };
    const requestedPaths: string[] = [];
    const cleanPdf = await generatePdfReport(cleanRun, async (relPath) => {
      requestedPaths.push(relPath);
      return tinyPng;
    });
    assert.equal(cleanPdf.subarray(0, 5).toString("ascii"), "%PDF-");
    assert.ok(requestedPaths.includes(`runs/${SAMPLE_RUN.id}/step-1.png`));
    assert.ok(requestedPaths.includes(`runs/${SAMPLE_RUN.id}/step-21.png`));
    assert.ok(cleanPdf.length > pdfBuffer.length);

    // Verify missing screenshots (null artifact) do not crash PDF export
    const missingShotPdf = await generatePdfReport(cleanRun, async () => null);
    assert.equal(missingShotPdf.subarray(0, 5).toString("ascii"), "%PDF-");
  });
});

describe("Run history filters & Prisma where builder", () => {
  it("parses filter params safely and builds user-scoped Prisma where clause", () => {
    const filters = parseRunFilters({
      q: "example.com",
      status: "COMPLETED",
      issues: "CRITICAL_OR_HIGH",
      minHealth: "50",
      maxHealth: "90",
      from: "2026-12-01",
      to: "2026-12-12",
      page: "2",
      pageSize: "15",
    });

    assert.equal(filters.page, 2);
    assert.equal(filters.pageSize, 15);
    assert.equal(filters.status, "COMPLETED");

    const where = buildRunsWhereClause("user-abc", filters);
    assert.equal(where.userId, "user-abc");
    assert.equal(where.status, "COMPLETED");
    assert.ok(Array.isArray(where.OR));
    assert.deepEqual(where.healthScore, { gte: 50, lte: 90 });
    assert.ok(where.createdAt);
    assert.deepEqual(where.issues, { some: { severity: { in: ["CRITICAL", "HIGH"] } } });
  });

  it("formats run timestamps deterministically in UTC to avoid SSR hydration mismatches", () => {
    assert.equal(formatUtcTimestamp("2026-12-14T05:44:11.458Z"), "Dec 14, 2026, 05:44 UTC");
    assert.equal(formatUtcTimestamp("invalid-date"), "—");
  });
});

describe("Dashboard analytics calculation", () => {
  it("computes real pass rate, average health score, severity counts, and 14-day trend", () => {
    const now = new Date("2026-12-12T12:00:00.000Z");
    const analytics = buildAnalyticsFromRecords({
      now,
      runs: [
        {
          id: "r1",
          domain: "example.com",
          status: "COMPLETED",
          healthScore: 80,
          createdAt: new Date("2026-12-12T08:00:00.000Z"),
          _count: { issues: 2 },
        },
        {
          id: "r2",
          domain: "example.com",
          status: "COMPLETED",
          healthScore: 100,
          createdAt: new Date("2026-12-11T08:00:00.000Z"),
          _count: { issues: 0 },
        },
        {
          id: "r3",
          domain: "other.dev",
          status: "FAILED",
          healthScore: null,
          createdAt: new Date("2026-12-11T09:00:00.000Z"),
          _count: { issues: 1 },
        },
      ],
      severityGroups: [
        { severity: "HIGH", count: 2 },
        { severity: "LOW", count: 1 },
      ],
      categoryGroups: [{ category: "BROKEN_LINK", count: 3 }],
    });

    assert.equal(analytics.totalRuns, 3);
    assert.equal(analytics.completedRuns, 2);
    assert.equal(analytics.failedRuns, 1);
    assert.equal(analytics.passRate, 67);
    assert.equal(analytics.avgHealthScore, 90);
    assert.equal(analytics.totalIssues, 3);
    assert.equal(analytics.dailyTrend.length, 14);
    assert.equal(analytics.topDomains[0].domain, "example.com");
    assert.equal(analytics.topDomains[0].runs, 2);
  });
});
