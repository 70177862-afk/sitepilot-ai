import type { Page } from "playwright";
import { z } from "zod";
import {
  plannedActionSchema,
  type DomSnapshot,
  type PlannedAction,
  type RawDetectedIssue,
  type StepActionType,
  type TelemetrySummary,
  type WorkerCallbackEvent,
  type WorkerJobRequest,
} from "../contracts.js";
import type { WorkerEnv } from "../env.js";
import { logWorker } from "../logger.js";
import { resolveAndVerifyTargetUrl, validateTargetUrl } from "../security.js";
import { BrowserManager } from "./browser.js";
import { extractDomSnapshot } from "./dom-extractor.js";
import { computeHealthScore, TelemetryCollector } from "./telemetry.js";

export class JobCancelledError extends Error {
  constructor(message = "Test run cancelled.") {
    super(message);
    this.name = "JobCancelledError";
  }
}

export class JobTimeoutError extends Error {
  constructor(message = "Test run exceeded maximum execution time.") {
    super(message);
    this.name = "JobTimeoutError";
  }
}

export interface ExecutionOutput {
  healthScore: number;
  executiveSummary: string;
  telemetrySummary: TelemetrySummary;
  issues: RawDetectedIssue[];
  domSnapshot?: DomSnapshot;
  passedSteps: number;
  failedSteps: number;
  incompleteFlows?: string[];
}

const DESTRUCTIVE_TEXT_PATTERN =
  /\b(delete|remove|destroy|drop|logout|log out|sign out|purchase|buy now|pay now|checkout|unsubscribe|deactivate)\b/i;

async function captureScreenshotBase64(
  page: Page,
  runId?: string,
  stepNumber?: number
): Promise<string | undefined> {
  try {
    const buffer = await page.screenshot({
      type: "png",
      fullPage: false,
      animations: "disabled",
      timeout: 5000,
    });
    logWorker("info", "Captured step screenshot", {
      runId,
      stepNumber,
      bytes: buffer.length,
    });
    return buffer.toString("base64");
  } catch (err) {
    logWorker("warn", "Failed capturing step screenshot", {
      runId,
      stepNumber,
      error: err instanceof Error ? err.message : String(err),
    });
    return undefined;
  }
}

function throwIfAborted(signal: AbortSignal): void {
  if (signal.aborted) {
    const reason = signal.reason;
    if (reason instanceof JobTimeoutError) {
      throw reason;
    }
    throw new JobCancelledError(
      reason instanceof Error ? reason.message : "Test run was cancelled."
    );
  }
}

export async function executePlaywrightRun(params: {
  job: WorkerJobRequest;
  env: WorkerEnv;
  browserManager: BrowserManager;
  signal: AbortSignal;
  emit: (event: WorkerCallbackEvent) => Promise<boolean>;
}): Promise<ExecutionOutput> {
  const { job, env, browserManager, signal, emit } = params;
  const collector = new TelemetryCollector();

  const urlCheck = await resolveAndVerifyTargetUrl(job.targetUrl, env.ALLOW_LOCALHOST_TARGETS);
  if (!urlCheck.valid) {
    throw new Error(urlCheck.error);
  }
  collector.setTargetOrigin(new URL(urlCheck.url).origin);

  const session = await browserManager.createIsolatedSession(
    job.viewport,
    env.ACTION_TIMEOUT_MS,
    env.NAVIGATION_TIMEOUT_MS,
    env.ALLOW_LOCALHOST_TARGETS
  );
  const { page } = session;
  const detachTelemetry = collector.attach(page);
  const onAbort = () => {
    void session.close().catch(() => {});
  };
  signal.addEventListener("abort", onAbort, { once: true });

  let passedSteps = 0;
  let failedSteps = 0;
  let baselineScreenshot: string | undefined;
  let domSnapshot: DomSnapshot | undefined;

  const pendingRunningEmits: Array<Promise<unknown>> = [];
  const emitStep = async (
    stepNumber: number,
    actionType: StepActionType,
    description: string,
    status: "RUNNING" | "PASSED" | "FAILED" | "SKIPPED",
    extra?: {
      selector?: string;
      url?: string;
      durationMs?: number;
      errorDetail?: string;
      screenshotBase64?: string;
    }
  ) => {
    const promise = emit({
      type: "step:update",
      runId: job.runId,
      stepNumber,
      actionType,
      description,
      status,
      selector: extra?.selector,
      url: extra?.url,
      durationMs: extra?.durationMs,
      errorDetail: extra?.errorDetail,
      screenshotBase64: extra?.screenshotBase64,
      telemetrySummary: collector.getSummary(),
      timestamp: new Date().toISOString(),
    });
    if (status === "RUNNING") {
      // Do not block the next Playwright action on live RUNNING status HTTP round-trips
      pendingRunningEmits.push(promise);
      return;
    }
    await promise;
  };

  try {
    throwIfAborted(signal);

    // Step 1: Navigate to target URL
    await emit({
      type: "run:stage",
      runId: job.runId,
      stage: "INIT",
      timestamp: new Date().toISOString(),
    });

    const navStart = Date.now();
    collector.setCurrentStep(1);
    await emitStep(1, "NAVIGATE", `Navigate to ${urlCheck.url}`, "RUNNING", {
      url: urlCheck.url,
    });

    try {
      const response = await page.goto(urlCheck.url, {
        waitUntil: "domcontentloaded",
        timeout: env.NAVIGATION_TIMEOUT_MS,
      });

      // Allow short network settle without blocking long-lived connections
      await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {});

      const loadTimeMs = Date.now() - navStart;
      collector.setLoadTime(loadTimeMs);
      baselineScreenshot = await captureScreenshotBase64(page, job.runId, 1);

      const status = response?.status();
      if (status && status >= 400) {
        const errorDetail = `Initial navigation returned HTTP ${status}.`;
        failedSteps += 1;
        await emitStep(1, "NAVIGATE", `Navigate to ${urlCheck.url}`, "FAILED", {
          url: page.url(),
          durationMs: loadTimeMs,
          errorDetail,
          screenshotBase64: baselineScreenshot,
        });
      } else {
        passedSteps += 1;
        if (baselineScreenshot) {
          collector.attachScreenshotToStepSignals(1, baselineScreenshot);
        }
        await emitStep(1, "NAVIGATE", `Navigate to ${urlCheck.url}`, "PASSED", {
          url: page.url(),
          durationMs: loadTimeMs,
          screenshotBase64: baselineScreenshot,
        });
      }
    } catch (err) {
      throwIfAborted(signal);
      const errorDetail = err instanceof Error ? err.message : String(err);
      const screenshot = await captureScreenshotBase64(page, job.runId, 1);
      failedSteps += 1;
      await emitStep(1, "NAVIGATE", `Navigate to ${urlCheck.url}`, "FAILED", {
        url: urlCheck.url,
        durationMs: Date.now() - navStart,
        errorDetail,
        screenshotBase64: screenshot,
      });
      throw new Error(`Unable to load target URL: ${errorDetail}`);
    }

    throwIfAborted(signal);

    // Step 2: Inspect DOM structure
    const inspectStart = Date.now();
    collector.setCurrentStep(2);
    await emitStep(2, "INSPECT", "Inspect page DOM and interactive elements", "RUNNING", {
      url: page.url(),
    });

    domSnapshot = await extractDomSnapshot(page);
    if (job.depth === "STANDARD" && domSnapshot.auditMetrics) {
      domSnapshot.auditMetrics.responsiveChecks = await runResponsiveViewportChecks(
        page,
        job.viewport
      );
    }
    collector.setDiscoveredLinksIfUnchecked(domSnapshot.links.length);
    collector.setAuditMetrics(domSnapshot.auditMetrics);
    passedSteps += 1;

    await emit({
      type: "run:stage",
      runId: job.runId,
      stage: "INSPECT",
      domSnapshot,
      timestamp: new Date().toISOString(),
    });

    await emitStep(2, "INSPECT", "Inspect page DOM and interactive elements", "PASSED", {
      url: page.url(),
      durationMs: Date.now() - inspectStart,
    });

    const accessBlockReason = detectAccessBlock(domSnapshot);
    if (accessBlockReason) {
      throw new Error(`Testing blocked by anti-bot/CAPTCHA or access protection: ${accessBlockReason}`);
    }

    throwIfAborted(signal);

    // Build action steps: use explicit plannedSteps, request AI plan via planCallbackUrl, or fall back to deterministic checks
    let stepsToRun: PlannedAction[];
    if (job.plannedSteps && job.plannedSteps.length > 0) {
      stepsToRun = job.plannedSteps.slice(0, job.maxSteps);
      logWorker("info", "Using pre-supplied plannedSteps", {
        runId: job.runId,
        stepsCount: stepsToRun.length,
      });
    } else if (job.planCallbackUrl) {
      const planStageDelivered = await emit({
        type: "run:stage",
        runId: job.runId,
        stage: "PLAN",
        domSnapshot,
        timestamp: new Date().toISOString(),
      });
      if (!planStageDelivered) {
        logWorker("warn", "Failed delivering PLAN stage callback", { runId: job.runId });
      }
      stepsToRun = await requestPlannedSteps({
        planCallbackUrl: job.planCallbackUrl,
        sharedSecret: env.WORKER_SHARED_SECRET,
        domSnapshot,
        depth: job.depth,
        maxSteps: job.maxSteps,
        runId: job.runId,
        signal,
      });
    } else {
      stepsToRun = buildDeterministicSteps(domSnapshot, job.depth, job.maxSteps);
    }

    const executeStageDelivered = await emit({
      type: "run:stage",
      runId: job.runId,
      stage: "EXECUTE",
      timestamp: new Date().toISOString(),
    });
    if (!executeStageDelivered) {
      logWorker("warn", "Failed delivering EXECUTE stage callback", { runId: job.runId });
    } else {
      logWorker("info", "Transitioned run to EXECUTE stage", {
        runId: job.runId,
        stepsCount: stepsToRun.length,
        plannedFlows: stepsToRun.map((s) => `${s.stepNumber}:${s.actionType}`),
      });
    }

    let stepNum = 3;
    for (const action of stepsToRun) {
      throwIfAborted(signal);
      if (stepNum > job.maxSteps) {
        break;
      }

      const stepStart = Date.now();
      collector.setCurrentStep(stepNum);
      await emitStep(stepNum, action.actionType, action.description, "RUNNING", {
        selector: action.selector,
        url: page.url(),
      });

      try {
        if (action.actionType === "CHECK_LINKS") {
          const linkResult = await checkDiscoveredLinks({
            page,
            links: domSnapshot.links,
            allowLocalhost: env.ALLOW_LOCALHOST_TARGETS,
            timeoutMs: env.LINK_CHECK_TIMEOUT_MS,
            collector,
            stepNumber: stepNum,
            baselineScreenshot,
            signal,
          });

          if (linkResult.brokenCount > 0) {
            failedSteps += 1;
            await emitStep(stepNum, action.actionType, action.description, "FAILED", {
              url: page.url(),
              durationMs: Date.now() - stepStart,
              errorDetail: `${linkResult.brokenCount} broken link(s) detected out of ${linkResult.checkedCount} checked.`,
              screenshotBase64: baselineScreenshot,
            });
          } else {
            passedSteps += 1;
            await emitStep(stepNum, action.actionType, action.description, "PASSED", {
              url: page.url(),
              durationMs: Date.now() - stepStart,
            });
          }
        } else {
          await executeSingleAction({
            page,
            action,
            timeoutMs: env.ACTION_TIMEOUT_MS,
            allowLocalhost: env.ALLOW_LOCALHOST_TARGETS,
          });
          const screenshot = await captureScreenshotBase64(page, job.runId, 1);
          if (screenshot) {
            collector.attachScreenshotToStepSignals(stepNum, screenshot);
          }
          passedSteps += 1;
          await emitStep(stepNum, action.actionType, action.description, "PASSED", {
            selector: action.selector,
            url: page.url(),
            durationMs: Date.now() - stepStart,
            screenshotBase64: screenshot,
          });
        }
      } catch (err) {
        throwIfAborted(signal);
        const errorDetail = err instanceof Error ? err.message : String(err);
        const failureScreenshot = (await captureScreenshotBase64(page, job.runId, stepNum)) ?? baselineScreenshot;
        collector.recordStepFailure({
          category:
            action.actionType === "FILL" || action.actionType === "SUBMIT"
              ? "FORM_ERROR"
              : "INTERACTION_FAILURE",
          pageUrl: page.url(),
          selector: action.selector,
          description: action.description,
          errorDetail,
          stepNumber: stepNum,
          screenshotBase64: failureScreenshot,
        });
        failedSteps += 1;
        await emitStep(stepNum, action.actionType, action.description, "FAILED", {
          selector: action.selector,
          url: page.url(),
          durationMs: Date.now() - stepStart,
          errorDetail,
          screenshotBase64: failureScreenshot,
        });
      }

      stepNum += 1;
    }

    throwIfAborted(signal);

    // Execute dynamic post-login/multi-page instruction flows (products, add-to-cart, cart, checkout)
    // only when observed in the live DOM after initial steps.
    const flowReport = await executeDynamicInstructionFlows({
      page,
      instructions: job.instructions,
      startStepNum: stepNum,
      maxSteps: job.maxSteps,
      timeoutMs: env.ACTION_TIMEOUT_MS,
      signal,
      collector,
      baselineScreenshot,
      emitStep,
    });
    passedSteps += flowReport.passedSteps;
    failedSteps += flowReport.failedSteps;

    throwIfAborted(signal);
    if (pendingRunningEmits.length > 0) {
      await Promise.allSettled(pendingRunningEmits);
    }

    await emit({
      type: "run:stage",
      runId: job.runId,
      stage: "REPORT",
      timestamp: new Date().toISOString(),
    });

    const issues = collector.toDetectedIssues(baselineScreenshot);
    const prelimSummary = collector.getSummary();
    const uncheckedDiscoveredLinks =
      (prelimSummary.linksDiscovered ?? 0) > 0 && prelimSummary.linksChecked === 0;
    collector.setAuditCoverage({
      passedChecks: passedSteps,
      failedChecks: failedSteps + flowReport.summary.failed.length,
      skippedChecks: flowReport.summary.skipped.length + (uncheckedDiscoveredLinks ? 1 : 0),
      unavailableChecks: 0,
      notApplicableChecks: (prelimSummary.linksDiscovered ?? 0) === 0 ? 1 : 0,
    });
    const telemetrySummary = collector.getSummary();
    const incompleteFlows = [...flowReport.summary.failed, ...flowReport.summary.skipped];
    const healthScore = computeHealthScore({
      passedSteps,
      failedSteps,
      issues,
      skippedFlows: flowReport.summary.skipped.length,
      failedFlows: flowReport.summary.failed.length,
      uncheckedDiscoveredLinks,
      auditMetrics: domSnapshot?.auditMetrics,
    });
    const executiveSummary = buildExecutiveSummary({
      targetUrl: urlCheck.url,
      passedSteps,
      failedSteps,
      issues,
      telemetrySummary,
      flowReport: flowReport.summary,
    });

    logWorker("info", "Playwright run finished", {
      runId: job.runId,
      passedSteps,
      failedSteps,
      issuesCount: issues.length,
      incompleteFlowsCount: incompleteFlows.length,
      healthScore,
    });

    return {
      healthScore,
      executiveSummary,
      telemetrySummary,
      issues,
      domSnapshot,
      passedSteps,
      failedSteps,
      incompleteFlows,
    };
  } finally {
    signal.removeEventListener("abort", onAbort);
    collector.setCurrentStep(undefined);
    detachTelemetry();
    await session.close();
  }
}

function buildDeterministicSteps(
  snapshot: DomSnapshot,
  depth: "SMOKE" | "STANDARD",
  maxSteps: number
): PlannedAction[] {
  const actions: PlannedAction[] = [];
  let nextStep = 3;

  if (snapshot.links.length > 0 && nextStep <= maxSteps) {
    actions.push({
      stepNumber: nextStep++,
      actionType: "CHECK_LINKS",
      description: `Verify ${Math.min(snapshot.links.length, 10)} visible page links`,
    });
  }

  if (depth === "STANDARD") {
    const safeButtons = snapshot.buttons
      .filter((btn) => {
        const label = `${btn.text ?? ""} ${btn.ariaLabel ?? ""}`.trim();
        return !DESTRUCTIVE_TEXT_PATTERN.test(label) && btn.type !== "submit";
      })
      .slice(0, 2);

    for (const btn of safeButtons) {
      if (nextStep > maxSteps) break;
      const label = btn.text || btn.ariaLabel || btn.selector;
      actions.push({
        stepNumber: nextStep++,
        actionType: "CLICK",
        description: `Click interactive control "${label.slice(0, 48)}"`,
        selector: btn.selector,
      });
    }

    const textInput = snapshot.inputs.find(
      (input) => !input.type || ["text", "search", "email"].includes(input.type.toLowerCase())
    );
    if (textInput && nextStep <= maxSteps) {
      const sampleValue =
        textInput.type?.toLowerCase() === "email" ? "qa-probe@example.com" : "SitePilot probe";
      actions.push({
        stepNumber: nextStep++,
        actionType: "FILL",
        description: `Test input field "${textInput.name || textInput.placeholder || textInput.selector}"`,
        selector: textInput.selector,
        value: sampleValue,
      });
    }
  }

  return actions;
}

async function checkDiscoveredLinks(params: {
  page: Page;
  links: DomSnapshot["links"];
  allowLocalhost: boolean;
  timeoutMs: number;
  collector: TelemetryCollector;
  stepNumber: number;
  baselineScreenshot?: string;
  signal: AbortSignal;
}): Promise<{ checkedCount: number; brokenCount: number }> {
  const { page, links, allowLocalhost, timeoutMs, collector, stepNumber, baselineScreenshot, signal } =
    params;
  const pageOrigin = new URL(page.url()).origin;
  const seen = new Set<string>();
  const targets: Array<{ url: string; selector: string; isExternal: boolean }> = [];
  let discovered = 0;
  let skipped = 0;

  for (const link of links) {
    if (!link.href || seen.has(link.href)) continue;
    seen.add(link.href);
    discovered += 1;
    const check = validateTargetUrl(link.href, allowLocalhost);
    if (!check.valid || targets.length >= 10) {
      skipped += 1;
      continue;
    }
    const isExternal = new URL(check.url).origin !== pageOrigin;
    targets.push({ url: check.url, selector: link.selector, isExternal });
  }

  let brokenCount = 0;
  let internalChecked = 0;
  let externalChecked = 0;
  for (const target of targets) {
    throwIfAborted(signal);
    if (target.isExternal) externalChecked += 1;
    else internalChecked += 1;
    try {
      const response = await page.context().request.get(target.url, {
        timeout: timeoutMs,
        failOnStatusCode: false,
        maxRedirects: 5,
      });

      const status = response.status();
      if (status >= 400) {
        brokenCount += 1;
        collector.recordBrokenLink({
          pageUrl: page.url(),
          linkUrl: target.url,
          selector: target.selector,
          httpStatus: status,
          stepNumber,
          screenshotBase64: baselineScreenshot,
        });
      }
    } catch (err) {
      brokenCount += 1;
      collector.recordBrokenLink({
        pageUrl: page.url(),
        linkUrl: target.url,
        selector: target.selector,
        errorDetail: err instanceof Error ? err.message : String(err),
        stepNumber,
        screenshotBase64: baselineScreenshot,
      });
    }
  }

  collector.recordLinkAudit({
    discovered,
    checked: targets.length,
    skipped,
    internalChecked,
    externalChecked,
  });
  return { checkedCount: targets.length, brokenCount };
}

async function requestPlannedSteps(params: {
  planCallbackUrl: string;
  sharedSecret: string;
  domSnapshot: DomSnapshot;
  depth: "SMOKE" | "STANDARD";
  maxSteps: number;
  runId: string;
  signal: AbortSignal;
}): Promise<PlannedAction[]> {
  const { planCallbackUrl, sharedSecret, domSnapshot, depth, maxSteps, runId, signal } = params;
  const startMs = Date.now();
  logWorker("info", "Requesting AI test plan", {
    runId,
    planCallbackUrl,
    linksCount: domSnapshot.links.length,
    buttonsCount: domSnapshot.buttons.length,
    inputsCount: domSnapshot.inputs.length,
  });

  try {
    const response = await fetch(planCallbackUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Worker-Secret": sharedSecret,
      },
      body: JSON.stringify({ domSnapshot }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]),
    });

    if (!response.ok) {
      logWorker("warn", "Plan callback returned non-OK status; using deterministic steps", {
        runId,
        status: response.status,
        durationMs: Date.now() - startMs,
      });
      return buildDeterministicSteps(domSnapshot, depth, maxSteps);
    }

    const payload = (await response.json()) as { plannedSteps?: unknown; planSource?: string };
    const parsed = z.array(plannedActionSchema).min(1).max(20).safeParse(payload.plannedSteps);
    if (!parsed.success) {
      logWorker("warn", "Plan callback returned invalid steps; using deterministic steps", {
        runId,
        durationMs: Date.now() - startMs,
      });
      return buildDeterministicSteps(domSnapshot, depth, maxSteps);
    }

    logWorker("info", "Received AI test plan", {
      runId,
      planSource: payload.planSource ?? "unknown",
      stepsCount: parsed.data.length,
      durationMs: Date.now() - startMs,
    });
    return parsed.data.slice(0, maxSteps);
  } catch (err) {
    throwIfAborted(signal);
    logWorker("warn", "Plan callback failed; falling back to deterministic steps", {
      runId,
      durationMs: Date.now() - startMs,
      error: err instanceof Error ? err.message : String(err),
    });
    return buildDeterministicSteps(domSnapshot, depth, maxSteps);
  }
}

async function executeSingleAction(params: {
  page: Page;
  action: PlannedAction;
  timeoutMs: number;
  allowLocalhost: boolean;
}): Promise<void> {
  const { page, action, timeoutMs, allowLocalhost } = params;

  switch (action.actionType) {
    case "CLICK": {
      if (!action.selector) throw new Error("Missing selector for CLICK action.");
      await page.locator(action.selector).first().click({ timeout: timeoutMs });
      await page.waitForLoadState("domcontentloaded", { timeout: 3000 }).catch(() => {});
      break;
    }
    case "FILL": {
      if (!action.selector) throw new Error("Missing selector for FILL action.");
      await page
        .locator(action.selector)
        .first()
        .fill(action.value ?? "SitePilot test", { timeout: timeoutMs });
      break;
    }
    case "SUBMIT": {
      if (!action.selector) throw new Error("Missing selector for SUBMIT action.");
      await page.locator(action.selector).first().click({ timeout: timeoutMs });
      await page.waitForLoadState("domcontentloaded", { timeout: 3000 }).catch(() => {});
      break;
    }
    case "ASSERT": {
      const selectorNorm = (action.selector ?? "").trim().toLowerCase();
      const isTitleAssertion =
        selectorNorm === "title" ||
        selectorNorm === "head > title" ||
        selectorNorm === "head title" ||
        selectorNorm === "document.title" ||
        (!action.selector && /\b(document|page)\s*title\b/i.test(action.description));

      if (isTitleAssertion) {
        const actualTitle = (await page.title()).trim();
        if (action.expectedText) {
          const expected = action.expectedText.trim();
          if (!actualTitle.toLowerCase().includes(expected.toLowerCase())) {
            throw new Error(
              `Document title "${actualTitle}" did not match expected "${expected}".`
            );
          }
        } else if (!actualTitle) {
          throw new Error("Document title is empty.");
        }
        break;
      }

      if (action.selector) {
        await page.locator(action.selector).first().waitFor({ state: "visible", timeout: timeoutMs });
      }
      if (action.expectedText) {
        const targetText = action.selector
          ? await page.locator(action.selector).first().innerText({ timeout: timeoutMs })
          : await page.locator("body").innerText({ timeout: timeoutMs });
        if (!targetText.includes(action.expectedText)) {
          throw new Error(`Expected text "${action.expectedText}" was not found on the page.`);
        }
      }
      break;
    }
    case "WAIT": {
      await page.waitForTimeout(Math.min(2000, timeoutMs));
      break;
    }
    case "NAVIGATE": {
      if (action.value) {
        const navCheck = validateTargetUrl(action.value, allowLocalhost);
        if (!navCheck.valid) {
          throw new Error(`Blocked unsafe NAVIGATE target: ${navCheck.error}`);
        }
        await page.goto(navCheck.url, { waitUntil: "domcontentloaded", timeout: timeoutMs });
      }
      break;
    }
    case "INSPECT":
    case "CHECK_LINKS":
      break;
  }
}

interface FlowStatusSummary {
  completed: string[];
  failed: string[];
  skipped: string[];
}

async function executeDynamicInstructionFlows(params: {
  page: Page;
  instructions?: string;
  startStepNum: number;
  maxSteps: number;
  timeoutMs: number;
  signal: AbortSignal;
  collector: TelemetryCollector;
  baselineScreenshot?: string;
  emitStep: (
    stepNumber: number,
    actionType: StepActionType,
    description: string,
    status: "RUNNING" | "PASSED" | "FAILED" | "SKIPPED",
    extra?: {
      selector?: string;
      url?: string;
      durationMs?: number;
      errorDetail?: string;
      screenshotBase64?: string;
    }
  ) => Promise<void>;
}): Promise<{ passedSteps: number; failedSteps: number; summary: FlowStatusSummary }> {
  const {
    page,
    instructions,
    startStepNum,
    maxSteps,
    timeoutMs,
    signal,
    collector,
    baselineScreenshot,
    emitStep,
  } = params;

  const text = instructions?.trim() || "";
  const requested: Array<
    | "products"
    | "product-details"
    | "add-to-cart"
    | "remove-from-cart"
    | "cart"
    | "checkout-validation"
    | "checkout"
    | "order-overview"
    | "order-completion"
  > = [];
  if (/\b(products?|inventory|catalog|items?)\b/i.test(text)) requested.push("products");
  if (/\b(product\s+details?|item\s+details?|detail\s+page|open\s+(?:a\s+)?product)\b/i.test(text)) {
    requested.push("product-details");
  }
  if (
    /\b(add[- ]to[- ]cart|add\s+(?:\w+\s+)?(?:products?|items?|both))\b/i.test(text) ||
    (/\bproducts?\b/i.test(text) && /\bcarts?\b/i.test(text) && /\b(two|2|remove|checkout)\b/i.test(text))
  ) {
    requested.push("add-to-cart");
  }
  if (/\b(remove[- ]from[- ]cart|remove\s+(?:a|an|one|the)?\s*(?:products?|items?)|remove)\b/i.test(text)) {
    requested.push("remove-from-cart");
  }
  if (/\b(carts?|basket)\b/i.test(text)) requested.push("cart");
  if (/\b(validation|required\s+fields?|empty[- ]?(?:field|checkout))\b/i.test(text)) {
    requested.push("checkout-validation");
  }
  if (/\b(checkout|orders?)\b/i.test(text)) requested.push("checkout");
  if (/\b(overview|totals?|summary|order\s+completion|complete\s+order|place\s+order|finish\s+order)\b/i.test(text)) {
    requested.push("order-overview");
  }
  if (/\b(order\s+completion|complete\s+order|place\s+order|finish\s+order|confirmation)\b/i.test(text)) {
    requested.push("order-completion");
  }

  const summary: FlowStatusSummary = { completed: [], failed: [], skipped: [] };
  if (requested.length === 0) {
    return { passedSteps: 0, failedSteps: 0, summary };
  }

  let stepNum = startStepNum;
  let passedSteps = 0;
  let failedSteps = 0;

  const runDynamicStep = async (
    flowName: string,
    actionType: StepActionType,
    description: string,
    selector: string | undefined,
    fn: () => Promise<void>
  ): Promise<boolean> => {
    if (stepNum > maxSteps) {
      summary.skipped.push(`${flowName} (step budget reached: ${maxSteps} max)`);
      return false;
    }
    throwIfAborted(signal);
    const currentStep = stepNum++;
    const stepStart = Date.now();
    collector.setCurrentStep(currentStep);
    await emitStep(currentStep, actionType, description, "RUNNING", {
      selector,
      url: page.url(),
    });

    try {
      await fn();
      const shot = await captureScreenshotBase64(page, undefined, currentStep);
      if (shot) collector.attachScreenshotToStepSignals(currentStep, shot);
      passedSteps += 1;
      await emitStep(currentStep, actionType, description, "PASSED", {
        selector,
        url: page.url(),
        durationMs: Date.now() - stepStart,
        screenshotBase64: shot,
      });
      return true;
    } catch (err) {
      throwIfAborted(signal);
      const errorDetail = err instanceof Error ? err.message : String(err);
      const failureShot = (await captureScreenshotBase64(page, undefined, currentStep)) ?? baselineScreenshot;
      collector.recordStepFailure({
        category: actionType === "FILL" || actionType === "SUBMIT" ? "FORM_ERROR" : "INTERACTION_FAILURE",
        pageUrl: page.url(),
        selector,
        description,
        errorDetail,
        stepNumber: currentStep,
        screenshotBase64: failureShot,
      });
      failedSteps += 1;
      await emitStep(currentStep, actionType, description, "FAILED", {
        selector,
        url: page.url(),
        durationMs: Date.now() - stepStart,
        errorDetail,
        screenshotBase64: failureShot,
      });
      return false;
    }
  };

  let snap = await extractDomSnapshot(page);

  if (requested.includes("products")) {
    const hasProductsContext =
      /(inventory|product|catalog)/i.test(page.url()) ||
      snap.headings.some((h) => /(product|inventory|catalog)/i.test(h)) ||
      snap.buttons.some((b) => /add to cart/i.test(`${b.text ?? ""} ${b.ariaLabel ?? ""}`));

    if (!hasProductsContext) {
      summary.skipped.push("products (page not reached)");
    } else {
      const ok = await runDynamicStep(
        "products",
        "ASSERT",
        "Verify products catalog page is visible",
        "body",
        async () => {
          const bodyText = await page.locator("body").innerText({ timeout: timeoutMs });
          if (!bodyText.trim()) throw new Error("Products page body was empty.");
        }
      );
      if (ok) summary.completed.push("products");
      else summary.failed.push("products");
    }
  }

  const readCartBadgeCount = async (): Promise<number> => {
    const badge = page
      .locator('.shopping_cart_badge, [data-test="shopping-cart-badge"], #cart-count')
      .first();
    const count = await badge.count().catch(() => 0);
    if (count === 0) return 0;
    const raw = (await badge.innerText().catch(() => "0")).trim();
    const num = Number.parseInt(raw, 10);
    return Number.isFinite(num) ? num : 0;
  };

  const catalogUrl = page.url();
  if (requested.includes("product-details")) {
    snap = await extractDomSnapshot(page);
    const detailLink = snap.links.find((l) =>
      /(inventory-item|product|item)/i.test(`${l.href ?? ""} ${l.selector}`)
    );
    if (!detailLink) {
      summary.skipped.push("product-details (product detail link not found)");
    } else {
      const beforeUrl = page.url();
      const ok = await runDynamicStep(
        "product-details",
        "CLICK",
        `Open product details via "${(detailLink.text || detailLink.selector).slice(0, 48)}"`,
        detailLink.selector,
        async () => {
          await page.locator(detailLink.selector).first().click({ timeout: timeoutMs });
          await page.waitForLoadState("domcontentloaded", { timeout: 3000 }).catch(() => {});
          const afterUrl = page.url();
          const hasDetailHeading = await page.locator("h1, h2, .inventory_details_name").count();
          if (afterUrl === beforeUrl && hasDetailHeading === 0) {
            throw new Error("Product detail page did not load after clicking product link.");
          }
        }
      );
      if (ok) {
        summary.completed.push("product-details");
        // Explicitly return to products catalog and verify catalog controls are visible before adding products
        const returned = await runDynamicStep(
          "return-to-catalog",
          "NAVIGATE",
          "Return to products catalog from product details",
          '[data-test="back-to-products"], #back-to-products',
          async () => {
            const backBtn = page
              .locator(
                '[data-test="back-to-products"], #back-to-products, button:has-text("Back to products"), a:has-text("Back to products")'
              )
              .first();
            if ((await backBtn.count().catch(() => 0)) > 0) {
              await backBtn.click({ timeout: timeoutMs });
            } else {
              await page.goBack({ waitUntil: "domcontentloaded", timeout: 4000 });
            }
            await page.waitForLoadState("domcontentloaded", { timeout: 3000 }).catch(() => {});
            const afterSnap = await extractDomSnapshot(page);
            const hasAddButtons = afterSnap.buttons.some((b) =>
              /add[- ]to[- ]cart/i.test(`${b.text ?? ""} ${b.ariaLabel ?? ""} ${b.selector}`)
            );
            if (!hasAddButtons && !page.url().includes(new URL(catalogUrl).pathname)) {
              throw new Error(`Did not return to products catalog (${catalogUrl}).`);
            }
          }
        );
        if (!returned) {
          summary.failed.push("return-to-catalog");
          for (const flow of [
            "add-to-cart",
            "cart",
            "remove-from-cart",
            "checkout-validation",
            "checkout",
            "order-overview",
            "order-completion",
          ]) {
            if (requested.includes(flow as (typeof requested)[number])) {
              summary.skipped.push(`${flow} (blocked: failed returning to products catalog)`);
            }
          }
          logWorker("info", "Workflow flow diagnostics", {
            requestedFlows: requested,
            executedFlows: summary.completed,
            failedFlows: summary.failed,
            blockedFlows: summary.skipped,
          });
          return { passedSteps, failedSteps, summary };
        }
      } else {
        summary.failed.push("product-details");
      }
    }
  }

  const markBlocked = (flows: string[], reason: string) => {
    for (const flow of flows) {
      if (requested.includes(flow as (typeof requested)[number])) {
        summary.skipped.push(`${flow} (blocked: ${reason})`);
      }
    }
  };

  let cartCountExpected = 0;
  if (requested.includes("add-to-cart")) {
    const wantsMultiple =
      /\b(two|2|multiple|both|second)\b/i.test(text) || requested.includes("remove-from-cart");
    const targetAdds = wantsMultiple ? 2 : 1;
    const addedSelectors = new Set<string>();
    let addedCount = 0;

    for (let i = 0; i < targetAdds; i++) {
      snap = await extractDomSnapshot(page);
      const addBtn = snap.buttons.find(
        (b) =>
          !addedSelectors.has(b.selector) &&
          /add[- ]to[- ]cart/i.test(`${b.text ?? ""} ${b.ariaLabel ?? ""} ${b.selector}`)
      );
      if (!addBtn) {
        if (addedCount < targetAdds) {
          summary.skipped.push(
            `add-to-cart (expected ${targetAdds} product(s), found only ${addedCount} Add to Cart button(s))`
          );
        }
        break;
      }

      const expectedCount = addedCount + 1;
      const ok = await runDynamicStep(
        "add-to-cart",
        "CLICK",
        `Add product #${expectedCount} to cart and verify count = ${expectedCount}`,
        addBtn.selector,
        async () => {
          await page.locator(addBtn.selector).first().click({ timeout: timeoutMs });
          await page.waitForTimeout(250);
          const afterBadge = await readCartBadgeCount();
          const afterRemoveCount = await page
            .locator('button:has-text("Remove"), [data-test^="remove-"]')
            .count()
            .catch(() => 0);
          if (afterBadge < expectedCount && afterRemoveCount < expectedCount) {
            throw new Error(
              `Expected cart count ${expectedCount} after adding product #${expectedCount}, got badge=${afterBadge}, removeButtons=${afterRemoveCount}.`
            );
          }
        }
      );

      if (ok) {
        addedSelectors.add(addBtn.selector);
        addedCount += 1;
      } else {
        summary.failed.push("add-to-cart");
        break;
      }
    }

    if (addedCount === targetAdds) {
      cartCountExpected = addedCount;
      summary.completed.push("add-to-cart");
    } else {
      markBlocked(
        ["cart", "remove-from-cart", "checkout-validation", "checkout", "order-overview", "order-completion"],
        `add-to-cart did not reach ${targetAdds} product(s) (added ${addedCount})`
      );
      return { passedSteps, failedSteps, summary };
    }
  }

  // Open shopping cart BEFORE removing an item when cart is requested (exact SauceDemo order)
  if (requested.includes("cart")) {
    snap = await extractDomSnapshot(page);
    const cartTarget =
      snap.links.find((l) => /cart/i.test(`${l.href ?? ""} ${l.text ?? ""} ${l.selector}`)) ??
      snap.buttons.find((b) => /cart/i.test(`${b.text ?? ""} ${b.ariaLabel ?? ""} ${b.selector}`));
    const fallbackCart = page
      .locator('.shopping_cart_link, [data-test="shopping-cart-link"], a[href*="cart"]')
      .first();

    const targetSelector = cartTarget?.selector ?? ".shopping_cart_link";
    const exists = cartTarget ? true : (await fallbackCart.count().catch(() => 0)) > 0;

    if (!exists) {
      summary.skipped.push("cart (cart link not found)");
      markBlocked(
        ["remove-from-cart", "checkout-validation", "checkout", "order-overview", "order-completion"],
        "cart link not found"
      );
      return { passedSteps, failedSteps, summary };
    }

    const ok = await runDynamicStep(
      "cart",
      "CLICK",
      cartCountExpected > 0
        ? `Open shopping cart and verify ${cartCountExpected} item(s)`
        : "Open shopping cart page",
      targetSelector,
      async () => {
        if (cartTarget) {
          await page.locator(cartTarget.selector).first().click({ timeout: timeoutMs });
        } else {
          await fallbackCart.click({ timeout: timeoutMs });
        }
        await page.waitForLoadState("domcontentloaded", { timeout: 3000 }).catch(() => {});
        const urlHasCart = /cart/i.test(page.url());
        const bodyText = await page.locator("body").innerText({ timeout: timeoutMs });
        if (!urlHasCart && !/\bcart\b/i.test(bodyText)) {
          throw new Error("Did not navigate to a verified shopping cart page.");
        }
        if (cartCountExpected > 0) {
          const itemCount = await page.locator(".cart_item").count().catch(() => 0);
          const badgeCount = await readCartBadgeCount();
          if (itemCount < cartCountExpected && badgeCount < cartCountExpected) {
            throw new Error(
              `Expected ${cartCountExpected} item(s) in cart, got cartItems=${itemCount}, badge=${badgeCount}.`
            );
          }
        }
      }
    );

    if (ok) {
      summary.completed.push("cart");
    } else {
      summary.failed.push("cart");
      markBlocked(
        ["remove-from-cart", "checkout-validation", "checkout", "order-overview", "order-completion"],
        "cart verification failed"
      );
      return { passedSteps, failedSteps, summary };
    }
  }

  if (requested.includes("remove-from-cart")) {
    snap = await extractDomSnapshot(page);
    const removeBtn = snap.buttons.find((b) =>
      /^remove\b|remove[- ]/i.test(`${b.text ?? ""} ${b.ariaLabel ?? ""} ${b.selector}`)
    );
    if (!removeBtn) {
      summary.skipped.push("remove-from-cart (Remove button not found on current page)");
      markBlocked(
        ["checkout-validation", "checkout", "order-overview", "order-completion"],
        "remove-from-cart could not execute"
      );
      return { passedSteps, failedSteps, summary };
    }

    const beforeBadge = await readCartBadgeCount();
    const beforeRemoveCount = await page
      .locator('button:has-text("Remove"), [data-test^="remove-"]')
      .count()
      .catch(() => 0);

    const ok = await runDynamicStep(
      "remove-from-cart",
      "CLICK",
      "Remove one product and verify remaining cart count",
      removeBtn.selector,
      async () => {
        await page.locator(removeBtn.selector).first().click({ timeout: timeoutMs });
        await page.waitForTimeout(250);
        const afterBadge = await readCartBadgeCount();
        const afterRemoveCount = await page
          .locator('button:has-text("Remove"), [data-test^="remove-"]')
          .count()
          .catch(() => 0);
        if (afterBadge >= beforeBadge && afterRemoveCount >= beforeRemoveCount) {
          throw new Error("Cart count and Remove button state did not decrease after Remove.");
        }
        if (cartCountExpected >= 2 && afterBadge !== 1 && afterRemoveCount !== 1) {
          throw new Error(
            `Expected cart count 1 after removing one item, got badge=${afterBadge}, removeButtons=${afterRemoveCount}.`
          );
        }
      }
    );

    if (ok) {
      summary.completed.push("remove-from-cart");
    } else {
      summary.failed.push("remove-from-cart");
      markBlocked(
        ["checkout-validation", "checkout", "order-overview", "order-completion"],
        "remove-from-cart verification failed"
      );
      return { passedSteps, failedSteps, summary };
    }
  }

  if (requested.includes("checkout")) {
    snap = await extractDomSnapshot(page);
    const checkoutBtn = snap.buttons.find((b) =>
      /\bcheckout\b/i.test(`${b.text ?? ""} ${b.ariaLabel ?? ""} ${b.selector}`)
    );
    if (!checkoutBtn) {
      summary.skipped.push("checkout (checkout button not found)");
      markBlocked(
        ["checkout-validation", "order-overview", "order-completion"],
        "checkout button not found"
      );
      return { passedSteps, failedSteps, summary };
    }

    const clickedCheckout = await runDynamicStep(
      "checkout",
      "CLICK",
      `Proceed to checkout via "${(checkoutBtn.text || checkoutBtn.selector).slice(0, 48)}"`,
      checkoutBtn.selector,
      async () => {
        await page.locator(checkoutBtn.selector).first().click({ timeout: timeoutMs });
        await page.waitForLoadState("domcontentloaded", { timeout: 3000 }).catch(() => {});
        if (!/checkout/i.test(page.url())) {
          const body = await page.locator("body").innerText({ timeout: timeoutMs });
          if (!/checkout/i.test(body)) {
            throw new Error("Checkout page did not load after clicking Checkout.");
          }
        }
      }
    );

    if (!clickedCheckout) {
      summary.failed.push("checkout");
      markBlocked(
        ["checkout-validation", "order-overview", "order-completion"],
        "failed navigating to checkout"
      );
      return { passedSteps, failedSteps, summary };
    }

    snap = await extractDomSnapshot(page);
    const continueBtn = snap.buttons.find((b) =>
      /\b(continue|next|submit)\b/i.test(`${b.text ?? ""} ${b.ariaLabel ?? ""} ${b.selector}`)
    );

    // Explicitly test empty-form validation before filling required fields when requested
    if (requested.includes("checkout-validation")) {
      if (!continueBtn) {
        summary.skipped.push("checkout-validation (continue button not found)");
      } else {
        const ok = await runDynamicStep(
          "checkout-validation",
          "SUBMIT",
          "Verify checkout required-field validation on empty submit",
          continueBtn.selector,
          async () => {
            await page.locator(continueBtn.selector).first().click({ timeout: timeoutMs });
            await page.waitForTimeout(250);
            const errLocator = page
              .locator('[data-test="error"], .error-message-container, [role="alert"]')
              .first();
            const errText =
              (await errLocator.count().catch(() => 0)) > 0
                ? (await errLocator.innerText().catch(() => "")).trim()
                : "";
            const bodyText = await page.locator("body").innerText({ timeout: timeoutMs });
            if (!errText && !/\b(required|error|invalid)\b/i.test(bodyText)) {
              throw new Error(
                "No validation error message was displayed for empty checkout fields."
              );
            }
          }
        );
        if (ok) summary.completed.push("checkout-validation");
        else summary.failed.push("checkout-validation");
      }
    }

    let checkoutOk = true;
    for (const input of snap.inputs.slice(0, 3)) {
      if (stepNum > maxSteps) {
        summary.skipped.push(`checkout (step budget reached: ${maxSteps} max)`);
        checkoutOk = false;
        break;
      }
      const hint = `${input.name ?? ""} ${input.placeholder ?? ""} ${input.selector}`;
      const value = /postal|zip/i.test(hint)
        ? "10001"
        : /last/i.test(hint)
          ? "Tester"
          : "SitePilot";
      const filled = await runDynamicStep(
        "checkout",
        "FILL",
        `Fill checkout field "${input.name || input.placeholder || input.selector}"`,
        input.selector,
        async () => {
          await page.locator(input.selector).first().fill(value, { timeout: timeoutMs });
        }
      );
      if (!filled) checkoutOk = false;
    }

    if (continueBtn && checkoutOk) {
      if (stepNum > maxSteps) {
        summary.skipped.push(`checkout (step budget reached: ${maxSteps} max)`);
        checkoutOk = false;
      } else {
        const beforeContinueUrl = page.url();
        const continued = await runDynamicStep(
          "checkout",
          "SUBMIT",
          `Continue to checkout overview via "${(continueBtn.text || continueBtn.selector).slice(0, 48)}"`,
          continueBtn.selector,
          async () => {
            await page.locator(continueBtn.selector).first().click({ timeout: timeoutMs });
            await page.waitForLoadState("domcontentloaded", { timeout: 3000 }).catch(() => {});
            const afterUrl = page.url();
            const hasFinish = await page
              .locator('#finish, [data-test="finish"], button:has-text("Finish"), button:has-text("Place Order")')
              .count()
              .catch(() => 0);
            const doneMarker = await page.locator("body").getAttribute("data-checkout").catch(() => null);
            if (afterUrl === beforeContinueUrl && hasFinish === 0 && doneMarker !== "done") {
              throw new Error(
                "Checkout did not advance to overview/confirmation after submitting fields."
              );
            }
          }
        );
        if (!continued) checkoutOk = false;
      }
    }

    if (checkoutOk) {
      summary.completed.push("checkout");
    } else {
      summary.failed.push("checkout");
      markBlocked(["order-overview", "order-completion"], "checkout fields/submit failed");
      return { passedSteps, failedSteps, summary };
    }

    if (requested.includes("order-overview")) {
      const ok = await runDynamicStep(
        "order-overview",
        "ASSERT",
        "Verify checkout overview product, quantity, and totals",
        "body",
        async () => {
          const bodyText = await page.locator("body").innerText({ timeout: timeoutMs });
          const hasOverview =
            /overview|step-two/i.test(page.url()) || /\b(overview|total|price|quantity|\$)\b/i.test(bodyText);
          if (!hasOverview) {
            throw new Error("Checkout overview details (item/quantity/totals) were not detected.");
          }
        }
      );
      if (ok) {
        summary.completed.push("order-overview");
      } else {
        summary.failed.push("order-overview");
        markBlocked(["order-completion"], "order overview verification failed");
        return { passedSteps, failedSteps, summary };
      }
    }

    if (requested.includes("order-completion")) {
      snap = await extractDomSnapshot(page);
      const finishBtn = snap.buttons.find((b) =>
        /\b(finish|complete\s+order|place\s+order)\b/i.test(
          `${b.text ?? ""} ${b.ariaLabel ?? ""} ${b.selector}`
        )
      );
      if (!finishBtn) {
        summary.skipped.push("order-completion (finish/place-order button not found)");
      } else {
        const ok = await runDynamicStep(
          "order-completion",
          "SUBMIT",
          `Complete order via "${(finishBtn.text || finishBtn.selector).slice(0, 48)}"`,
          finishBtn.selector,
          async () => {
            await page.locator(finishBtn.selector).first().click({ timeout: timeoutMs });
            await page.waitForLoadState("domcontentloaded", { timeout: 3000 }).catch(() => {});
            const urlComplete = /complete|confirmation|thank/i.test(page.url());
            const bodyText = await page.locator("body").innerText({ timeout: timeoutMs });
            const msgComplete = /\b(thank you|order complete|dispatched|confirmed)\b/i.test(bodyText);
            if (!urlComplete || !msgComplete) {
              throw new Error(
                `Order confirmation assertion failed (urlComplete=${urlComplete}, msgComplete=${msgComplete}).`
              );
            }
          }
        );
        if (ok) summary.completed.push("order-completion");
        else summary.failed.push("order-completion");
      }
    }
  }

  logWorker("info", "Workflow flow diagnostics", {
    requestedFlows: requested,
    executedFlows: summary.completed,
    failedFlows: summary.failed,
    blockedFlows: summary.skipped,
  });

  return { passedSteps, failedSteps, summary };
}

async function runResponsiveViewportChecks(
  page: Page,
  originalViewport: "DESKTOP" | "MOBILE"
): Promise<NonNullable<NonNullable<DomSnapshot["auditMetrics"]>["responsiveChecks"]>> {
  const presets: Array<{ preset: "DESKTOP" | "TABLET" | "MOBILE"; width: number; height: number }> = [
    { preset: "DESKTOP", width: 1440, height: 900 },
    { preset: "TABLET", width: 768, height: 1024 },
    { preset: "MOBILE", width: 390, height: 844 },
  ];
  const results: NonNullable<NonNullable<DomSnapshot["auditMetrics"]>["responsiveChecks"]> = [];

  try {
    for (const vp of presets) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(80);
      const metrics = (await page.evaluate(`(() => {
        const overflow = Math.max(0, Math.round((document.documentElement.scrollWidth || 0) - (window.innerWidth || 0)));
        const imgs = Array.from(document.querySelectorAll("img"));
        const brokenImagesCount = imgs.filter((img) => {
          const r = img.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && img.complete && img.naturalWidth === 0;
        }).length;
        return { horizontalOverflowPx: overflow, brokenImagesCount };
      })()`)) as { horizontalOverflowPx: number; brokenImagesCount: number };

      results.push({
        preset: vp.preset,
        width: vp.width,
        height: vp.height,
        horizontalOverflowPx: metrics.horizontalOverflowPx,
        brokenImagesCount: metrics.brokenImagesCount,
        passed: metrics.horizontalOverflowPx <= 4 && metrics.brokenImagesCount === 0,
      });
    }
  } catch {
    // Preserve partial responsive measurements if viewport resize is interrupted
  } finally {
    const restore =
      originalViewport === "MOBILE" ? { width: 390, height: 844 } : { width: 1440, height: 900 };
    await page.setViewportSize(restore).catch(() => {});
  }

  return results;
}

function detectAccessBlock(snapshot: DomSnapshot): string | null {
  const haystack = `${snapshot.title} ${snapshot.headings.join(" ")} ${snapshot.visibleTextExcerpt ?? ""}`.trim();
  if (!haystack) return null;
  if (/\b(verify you are human|checking your browser before accessing|just a moment\.\.\.|attention required!\s*\|\s*cloudflare)\b/i.test(haystack)) {
    return "Detected Cloudflare/anti-bot verification challenge.";
  }
  if (/\b(g-recaptcha|h-captcha|cf-turnstile|captcha)\b/i.test(haystack) && snapshot.inputs.length === 0) {
    return "Detected CAPTCHA gate preventing automated interaction.";
  }
  return null;
}

function buildExecutiveSummary(params: {
  targetUrl: string;
  passedSteps: number;
  failedSteps: number;
  issues: RawDetectedIssue[];
  telemetrySummary: TelemetrySummary;
  flowReport?: FlowStatusSummary;
}): string {
  const { targetUrl, passedSteps, failedSteps, issues, telemetrySummary, flowReport } = params;
  const flowParts: string[] = [];
  if (flowReport) {
    if (flowReport.completed.length > 0) {
      flowParts.push(`Completed flows: ${flowReport.completed.join(", ")}.`);
    }
    if (flowReport.failed.length > 0) {
      flowParts.push(`Failed/blocked flows: ${flowReport.failed.join(", ")}.`);
    }
    if (flowReport.skipped.length > 0) {
      flowParts.push(`Skipped/not reached: ${flowReport.skipped.join(", ")}.`);
    }
  }
  const flowSentence = flowParts.length > 0 ? ` ${flowParts.join(" ")}` : "";

  const linkPhrase =
    telemetrySummary.linksChecked > 0
      ? `${telemetrySummary.linksChecked} link(s) verified`
      : `no link checks executed (${telemetrySummary.linksDiscovered ?? 0} discovered)`;

  if (issues.length === 0 && failedSteps === 0) {
    return `Completed automated browser check of ${targetUrl}. All ${passedSteps} step(s) passed with ${linkPhrase} and no console, script, or HTTP errors detected.${flowSentence}`;
  }

  return `Completed automated browser check of ${targetUrl} (${passedSteps} step(s) passed, ${failedSteps} failed). Detected ${issues.length} verified issue(s) across ${telemetrySummary.linksChecked} checked link(s) (${telemetrySummary.linksDiscovered ?? telemetrySummary.linksChecked} discovered), ${telemetrySummary.consoleErrors} console error(s), ${telemetrySummary.pageErrors} page exception(s), and ${telemetrySummary.httpErrors + telemetrySummary.failedRequests} network error(s).${flowSentence}`;
}
