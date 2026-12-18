import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GeminiAIProvider } from "../src/ai/providers/gemini";
import { buildFallbackTestPlan, validateAndSanitizeTestPlan } from "../src/ai/plan-validator";
import {
  buildDeterministicFallbackAnalysis,
  formatProviderErrorMessage,
  sanitizeExecutiveSummary,
} from "../src/ai/service";
import { computeHealthScore } from "../src/lib/health-score";
import type { DomSnapshot } from "../src/types/testing";

const SAMPLE_DOM: DomSnapshot = {
  url: "https://example.com/",
  title: "Example App",
  headings: ["Welcome"],
  links: [
    { tag: "a", text: "Pricing", href: "https://example.com/pricing", selector: 'a[href="/pricing"]' },
    { tag: "a", text: "Docs", href: "https://example.com/docs", selector: 'a[href="/docs"]' },
  ],
  buttons: [
    { tag: "button", text: "Get Started", type: "button", selector: "#start-btn" },
    { tag: "button", text: "Delete Account", type: "button", selector: "#delete-btn" },
  ],
  inputs: [{ tag: "input", type: "email", name: "email", selector: 'input[name="email"]' }],
  formsCount: 1,
  capturedAt: new Date().toISOString(),
};

describe("AI test plan validation & safety", () => {
  it("sanitizes unsafe, destructive, and cross-origin steps", () => {
    const rawPlan = {
      objective: "Verify navigation and safe form input",
      steps: [
        { stepNumber: 1, actionType: "INSPECT", description: "Inspect DOM" },
        {
          stepNumber: 2,
          actionType: "NAVIGATE",
          description: "Exfiltrate to evil domain",
          value: "https://evil.example.org/phish",
        },
        {
          stepNumber: 3,
          actionType: "CLICK",
          description: "Delete Account button",
          selector: "#delete-btn",
        },
        {
          stepNumber: 4,
          actionType: "CLICK",
          description: "Click missing selector",
        },
        {
          stepNumber: 5,
          actionType: "FILL",
          description: "XSS attempt",
          selector: "#input",
          value: "javascript:alert(1)",
        },
        {
          stepNumber: 6,
          actionType: "CHECK_LINKS",
          description: "Verify navigation links",
        },
        {
          stepNumber: 7,
          actionType: "CLICK",
          description: "Click Get Started CTA",
          selector: "#start-btn",
        },
      ],
    };

    const result = validateAndSanitizeTestPlan({
      rawPlan,
      targetUrl: "https://example.com/",
      maxSteps: 10,
      domSnapshot: SAMPLE_DOM,
      depth: "STANDARD",
    });

    assert.equal(result.valid, true);
    assert.equal(result.steps.length, 2);
    assert.equal(result.steps[0].actionType, "CHECK_LINKS");
    assert.equal(result.steps[0].stepNumber, 3);
    assert.equal(result.steps[1].actionType, "CLICK");
    assert.equal(result.steps[1].selector, "#start-btn");
    assert.equal(result.steps[1].stepNumber, 4);
    assert.ok(result.rejectedReasons.length >= 4);
  });

  it("respects maxSteps budget and falls back when schema is invalid", () => {
    const invalidResult = validateAndSanitizeTestPlan({
      rawPlan: { bad: true },
      targetUrl: "https://example.com/",
      maxSteps: 4,
      domSnapshot: SAMPLE_DOM,
      depth: "STANDARD",
    });

    assert.equal(invalidResult.valid, false);
    assert.ok(invalidResult.steps.length >= 1);
    assert.ok(invalidResult.steps.length <= 2); // maxSteps(4) - 2 initial steps
  });

  it("builds deterministic fallback plans excluding destructive buttons", () => {
    const fallback = buildFallbackTestPlan({
      domSnapshot: SAMPLE_DOM,
      depth: "STANDARD",
      maxSteps: 8,
    });

    const selectors = fallback.steps.map((s) => s.selector).filter(Boolean);
    assert.equal(selectors.includes("#delete-btn"), false);
    assert.ok(fallback.steps.some((s) => s.actionType === "CHECK_LINKS"));
  });

  it("generates multi-step login + submit fallback plans using documented demo credentials", () => {
    const loginDom = {
      url: "https://www.saucedemo.com/",
      title: "Swag Labs",
      headings: ["Swag Labs"],
      links: [],
      buttons: [
        { tag: "input", type: "submit", text: "Login", selector: "#login-button" },
      ],
      inputs: [
        { tag: "input", type: "text", name: "user-name", placeholder: "Username", selector: "#user-name" },
        { tag: "input", type: "password", name: "password", placeholder: "Password", selector: "#password" },
      ],
      formsCount: 1,
      visibleTextExcerpt: "Accepted usernames are: standard_user locked_out_user Password for all users: secret_sauce",
      capturedAt: new Date().toISOString(),
    };

    const fallback = buildFallbackTestPlan({
      domSnapshot: loginDom,
      depth: "STANDARD",
      maxSteps: 12,
      instructions: "Test login, products, add to cart, cart, and checkout",
    });

    assert.equal(fallback.steps.length, 4);
    assert.deepEqual(
      fallback.steps.map((s) => [s.actionType, s.selector, s.value]),
      [
        ["FILL", "#user-name", "standard_user"],
        ["FILL", "#password", "secret_sauce"],
        ["SUBMIT", "#login-button", undefined],
        ["ASSERT", "body", undefined],
      ]
    );
  });
});

describe("GeminiAIProvider behavior & retries", () => {
  it("reports unconfigured when GEMINI_API_KEY is missing", () => {
    const provider = new GeminiAIProvider({ apiKey: "", model: "gemini-2.5-flash" });
    assert.equal(provider.isConfigured(), false);
  });

  it("parses structured test plans and retries transient 503 errors", async () => {
    const provider = new GeminiAIProvider({
      apiKey: "test-key-not-real",
      model: "gemini-2.5-flash",
      maxRetries: 1,
      timeoutMs: 5000,
    });

    let calls = 0;
    // Stub private getClient() on instance to verify retry & schema parsing without external network
    (provider as unknown as { getClient: () => unknown }).getClient = () => ({
      models: {
        generateContent: async () => {
          calls += 1;
          if (calls === 1) {
            throw new Error("503 Service Unavailable");
          }
          return {
            text: JSON.stringify({
              objective: "Check links and click Get Started",
              steps: [
                { stepNumber: 3, actionType: "CHECK_LINKS", description: "Check visible links" },
                {
                  stepNumber: 4,
                  actionType: "CLICK",
                  description: "Click Get Started",
                  selector: "#start-btn",
                },
              ],
            }),
          };
        },
      },
    });

    const plan = await provider.generateTestPlan({
      targetUrl: "https://example.com/",
      viewport: "DESKTOP",
      depth: "STANDARD",
      maxSteps: 8,
      domSnapshot: SAMPLE_DOM,
    });

    assert.equal(calls, 2);
    assert.equal(plan.steps.length, 2);
    assert.equal(plan.steps[1].selector, "#start-btn");
  });

  it("attaches screenshots and parses structured website analysis", async () => {
    const provider = new GeminiAIProvider({
      apiKey: "test-key-not-real",
      model: "gemini-2.5-flash",
      maxRetries: 0,
      timeoutMs: 5000,
    });

    let capturedContents: unknown;
    (provider as unknown as { getClient: () => unknown }).getClient = () => ({
      models: {
        generateContent: async (args: { contents: unknown }) => {
          capturedContents = args.contents;
          return {
            text: JSON.stringify({
              overallAssessment: "One broken link and one 500 API call found.",
              executiveSummary: "Audit found 2 verified defects on https://example.com/.",
              recommendations: [
                {
                  priority: "HIGH",
                  area: "API",
                  recommendation: "Fix 500 handler on /api/fail",
                  rationale: "Observed HTTP 500 in browser network telemetry.",
                },
              ],
              issueAnalyses: [],
            }),
          };
        },
      },
    });

    const analysis = await provider.analyzeWebsiteRun({
      targetUrl: "https://example.com/",
      viewport: "DESKTOP",
      depth: "STANDARD",
      passedSteps: 2,
      failedSteps: 1,
      stepSummaries: ["Step 1 [NAVIGATE] -> PASSED"],
      domSnapshot: SAMPLE_DOM,
      telemetrySummary: {
        consoleErrors: 0,
        consoleWarnings: 0,
        pageErrors: 0,
        failedRequests: 0,
        httpErrors: 1,
        brokenLinks: 1,
        linksChecked: 2,
        loadTimeMs: 120,
      },
      observedIssues: [],
      screenshots: [{ label: "Baseline", base64Png: "iVBORw0KGgo=" }],
    });

    assert.equal(analysis.recommendations.length, 1);
    assert.ok(Array.isArray(capturedContents));
  });

  it("classifies Gemini 403/429/timeout errors cleanly without leaking API keys", () => {
    const err403 = formatProviderErrorMessage(
      "analysis",
      new Error('{"error":{"code":403,"message":"The Gemini API free tier is not available for this project.","status":"PERMISSION_DENIED"}}')
    );
    assert.match(err403, /HTTP 403 PERMISSION_DENIED/i);
    assert.match(err403, /deterministic fallback/i);

    const err429 = formatProviderErrorMessage("planning", new Error("429 RESOURCE_EXHAUSTED"));
    assert.match(err429, /HTTP 429 RESOURCE_EXHAUSTED/i);

    const errTimeout = formatProviderErrorMessage("planning", new Error("Gemini generateTestPlan timed out after 12000ms."));
    assert.match(errTimeout, /timed out/i);

    const errSecret = formatProviderErrorMessage(
      "analysis",
      new Error("Request failed for https://example.com?key=AIzaSyDummySecretValue1234567890")
    );
    assert.equal(errSecret.includes("AIzaSyDummySecretValue1234567890"), false);
    assert.match(errSecret, /REDACTED/);
  });

  it("generates grounded deterministic recommendations only for real observed telemetry findings", () => {
    const clean = buildDeterministicFallbackAnalysis({
      providerName: "gemini",
      model: "gemini-2.5-flash",
      observedIssues: [],
      fallbackSummary: "Clean run.",
      degradedReason: "Fallback",
      telemetrySummary: {
        consoleErrors: 0,
        consoleWarnings: 0,
        pageErrors: 0,
        failedRequests: 0,
        httpErrors: 0,
        brokenLinks: 0,
        linksChecked: 5,
        loadTimeMs: 400,
        auditMetrics: {
          titleLength: 24,
          hasMetaDescription: true,
          hasCanonical: true,
          headingOrderValid: true,
          h1Count: 1,
          htmlLang: "en",
          totalImages: 2,
          imagesMissingAlt: 0,
          brokenImagesCount: 0,
          unlabeledButtons: 0,
          unlabeledInputs: 0,
          hasViewportMeta: true,
          horizontalOverflowPx: 0,
          viewportWidth: 1440,
          lcpMs: 900,
          clsScore: 0.01,
          responsiveChecks: [
            { preset: "DESKTOP", width: 1440, height: 900, horizontalOverflowPx: 0, brokenImagesCount: 0, passed: true },
            { preset: "TABLET", width: 768, height: 1024, horizontalOverflowPx: 0, brokenImagesCount: 0, passed: true },
            { preset: "MOBILE", width: 390, height: 844, horizontalOverflowPx: 0, brokenImagesCount: 0, passed: true },
          ],
        },
      },
    });
    assert.equal(clean.storedAnalysis.source, "fallback");
    assert.equal(clean.storedAnalysis.recommendations.length, 0);

    const withFindings = buildDeterministicFallbackAnalysis({
      providerName: "gemini",
      model: "gemini-2.5-flash",
      observedIssues: [],
      fallbackSummary: "Audit with findings.",
      degradedReason: "Fallback",
      telemetrySummary: {
        consoleErrors: 0,
        consoleWarnings: 0,
        pageErrors: 0,
        failedRequests: 0,
        httpErrors: 0,
        brokenLinks: 0,
        linksChecked: 5,
        loadTimeMs: 1200,
        auditMetrics: {
          titleLength: 10,
          hasMetaDescription: false,
          hasCanonical: false,
          headingOrderValid: false,
          h1Count: 1,
          htmlLang: "en",
          totalImages: 2,
          imagesMissingAlt: 1,
          brokenImagesCount: 0,
          unlabeledButtons: 0,
          unlabeledInputs: 1,
          hasViewportMeta: true,
          horizontalOverflowPx: 0,
          viewportWidth: 1440,
          lcpMs: 2800,
          clsScore: 0.15,
          responsiveChecks: [
            { preset: "DESKTOP", width: 1440, height: 900, horizontalOverflowPx: 0, brokenImagesCount: 0, passed: true },
            { preset: "MOBILE", width: 390, height: 844, horizontalOverflowPx: 24, brokenImagesCount: 0, passed: false },
          ],
        },
      },
    });
    const areas = withFindings.storedAnalysis.recommendations.map((r) => r.area);
    assert.deepEqual(areas, [
      "Responsiveness",
      "Accessibility (Automated)",
      "SEO Metadata",
      "Performance (Web Vitals)",
    ]);
  });

  it("removes misleading summary claims when quality findings or failed steps exist", () => {
    const sanitized = sanitizeExecutiveSummary({
      rawSummary:
        "All steps passed. Furthermore, the website is flawless and no defects or regressions were detected.",
      targetUrl: "https://example.com/",
      issuesCount: 0,
      passedSteps: 3,
      failedSteps: 1,
      telemetrySummary: {
        consoleErrors: 0,
        consoleWarnings: 0,
        pageErrors: 0,
        failedRequests: 0,
        httpErrors: 0,
        brokenLinks: 0,
        linksChecked: 1,
        loadTimeMs: 400,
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
        },
      },
    });
    assert.equal(/\bflawless\b/i.test(sanitized), false);
    assert.equal(/\ball steps passed\b/i.test(sanitized), false);
    assert.equal(/\bfurthermore\b/i.test(sanitized), false);
    assert.equal(/\bno defects or regressions were detected\b/i.test(sanitized), false);
    assert.match(sanitized, /3 step\(s\) passed/i);

    const sentenceStart = sanitizeExecutiveSummary({
      rawSummary: "Automated audit ran across all viewports. No defects or regressions were detected.",
      targetUrl: "https://example.com/",
      issuesCount: 1,
      passedSteps: 3,
      failedSteps: 0,
    });
    assert.match(sentenceStart, /\. Completed with findings\./);

    const exampleSummary = sanitizeExecutiveSummary({
      rawSummary:
        "All tests passed successfully for https://example.com/. Telemetry reports flawless responsive rendering. The target URL is fully functional, confirming the title without issues.",
      targetUrl: "https://example.com/",
      issuesCount: 0,
      passedSteps: 4,
      failedSteps: 0,
      telemetrySummary: {
        consoleErrors: 0,
        consoleWarnings: 0,
        pageErrors: 0,
        failedRequests: 0,
        httpErrors: 0,
        brokenLinks: 0,
        linksChecked: 1,
        loadTimeMs: 900,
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
        },
      },
    });
    assert.equal(/\bflawless\b/i.test(exampleSummary), false);
    assert.equal(/\bwithout issues\b/i.test(exampleSummary), false);
    assert.equal(/\bfully functional\b/i.test(exampleSummary), false);
    assert.match(exampleSummary, /The page works, but 3 SEO issues were found/i);
    assert.match(exampleSummary, /with quality findings noted/i);

    const recalculated = computeHealthScore({
      passedSteps: 4,
      failedSteps: 0,
      issues: [],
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
      },
    });
    assert.equal(recalculated, 92);
  });
});
