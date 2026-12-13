import type { Page } from "playwright";
import type { IssueCategory, IssueSeverity, RawDetectedIssue, TelemetrySummary } from "../contracts.js";

export interface TelemetrySignal {
  category: IssueCategory;
  severity: IssueSeverity;
  key: string;
  title: string;
  pageUrl: string;
  selector?: string;
  httpStatus?: number;
  requestUrl?: string;
  consoleMessage?: string;
  stackTrace?: string;
  observedAt: string;
  stepNumber?: number;
  screenshotBase64?: string;
}

export class TelemetryCollector {
  private consoleErrors = 0;
  private consoleWarnings = 0;
  private pageErrors = 0;
  private failedRequests = 0;
  private httpErrors = 0;
  private brokenLinks = 0;
  private linksChecked = 0;
  private loadTimeMs: number | null = null;
  private currentStepNumber: number | undefined;
  private targetOrigin: string | undefined;
  private signals = new Map<string, TelemetrySignal>();
  private unattached = false;

  public setTargetOrigin(origin: string): void {
    this.targetOrigin = origin;
  }

  public setCurrentStep(stepNumber?: number): void {
    this.currentStepNumber = stepNumber;
  }

  public setLoadTime(ms: number): void {
    this.loadTimeMs = Math.max(0, Math.round(ms));
  }

  public recordLinksChecked(count: number): void {
    this.linksChecked += count;
  }

  public attach(page: Page): () => void {
    const onConsole = (msg: import("playwright").ConsoleMessage) => {
      const type = msg.type();
      if (type === "warning") {
        this.consoleWarnings += 1;
        return;
      }
      if (type === "error") {
        const text = msg.text().trim();
        // Ignore browser's generic network error log if we already capture HTTP/requestfailed directly
        this.consoleErrors += 1;
        const pageUrl = page.url();
        const key = `CONSOLE:${pageUrl}:${text.slice(0, 160)}`;
        if (!this.signals.has(key)) {
          this.signals.set(key, {
            category: "CONSOLE_ERROR",
            severity: "MEDIUM",
            key,
            title: `Console error: ${text.slice(0, 80)}${text.length > 80 ? "..." : ""}`,
            pageUrl,
            consoleMessage: text,
            observedAt: new Date().toISOString(),
            stepNumber: this.currentStepNumber,
          });
        }
      }
    };

    const onPageError = (err: Error) => {
      this.pageErrors += 1;
      const pageUrl = page.url();
      const message = err.message || String(err);
      const key = `PAGEERROR:${pageUrl}:${message.slice(0, 160)}`;
      if (!this.signals.has(key)) {
        this.signals.set(key, {
          category: "PAGE_ERROR",
          severity: "CRITICAL",
          key,
          title: `Uncaught page exception: ${message.slice(0, 80)}${message.length > 80 ? "..." : ""}`,
          pageUrl,
          consoleMessage: message,
          stackTrace: err.stack,
          observedAt: new Date().toISOString(),
          stepNumber: this.currentStepNumber,
        });
      }
    };

    const onRequestFailed = (req: import("playwright").Request) => {
      const failureText = req.failure()?.errorText ?? "Request failed";
      // Ignore intentional aborts on page unload
      if (failureText.includes("ERR_ABORTED")) {
        return;
      }
      this.failedRequests += 1;
      const requestUrl = req.url();
      const pageUrl = page.url();
      const key = `REQFAIL:${req.method()}:${requestUrl}`;
      if (!this.signals.has(key)) {
        this.signals.set(key, {
          category: "NETWORK_ERROR",
          severity: "HIGH",
          key,
          title: `Failed ${req.method()} request to ${shortenUrl(requestUrl)}`,
          pageUrl,
          requestUrl,
          consoleMessage: failureText,
          observedAt: new Date().toISOString(),
          stepNumber: this.currentStepNumber,
        });
      }
    };

    const onResponse = (res: import("playwright").Response) => {
      const status = res.status();
      if (status < 400) return;

      const req = res.request();
      const requestUrl = res.url();
      // Ignore favicon 404 noise unless it's a document/api error
      if (status === 404 && requestUrl.endsWith("/favicon.ico")) {
        return;
      }

      // Do not treat third-party telemetry/analytics 401/403 responses as website functional bugs
      if (isThirdPartyTelemetryNoise(requestUrl, status, this.targetOrigin)) {
        return;
      }

      this.httpErrors += 1;
      const pageUrl = page.url();
      const severity: IssueSeverity = status >= 500 ? "CRITICAL" : "HIGH";
      const key = `HTTP:${status}:${req.method()}:${requestUrl}`;
      if (!this.signals.has(key)) {
        this.signals.set(key, {
          category: "NETWORK_ERROR",
          severity,
          key,
          title: `HTTP ${status} on ${req.method()} ${shortenUrl(requestUrl)}`,
          pageUrl,
          httpStatus: status,
          requestUrl,
          observedAt: new Date().toISOString(),
          stepNumber: this.currentStepNumber,
        });
      }
    };

    page.on("console", onConsole);
    page.on("pageerror", onPageError);
    page.on("requestfailed", onRequestFailed);
    page.on("response", onResponse);

    return () => {
      if (this.unattached) return;
      this.unattached = true;
      page.off("console", onConsole);
      page.off("pageerror", onPageError);
      page.off("requestfailed", onRequestFailed);
      page.off("response", onResponse);
    };
  }

  public recordBrokenLink(params: {
    pageUrl: string;
    linkUrl: string;
    selector?: string;
    httpStatus?: number;
    errorDetail?: string;
    stepNumber?: number;
    screenshotBase64?: string;
  }): void {
    this.brokenLinks += 1;
    const key = `LINK:${params.linkUrl}:${params.httpStatus ?? "ERR"}`;
    if (!this.signals.has(key)) {
      this.signals.set(key, {
        category: "BROKEN_LINK",
        severity: params.httpStatus && params.httpStatus >= 500 ? "CRITICAL" : "HIGH",
        key,
        title: params.httpStatus
          ? `Broken link (${params.httpStatus}): ${shortenUrl(params.linkUrl)}`
          : `Unreachable link: ${shortenUrl(params.linkUrl)}`,
        pageUrl: params.pageUrl,
        selector: params.selector,
        httpStatus: params.httpStatus,
        requestUrl: params.linkUrl,
        consoleMessage: params.errorDetail,
        observedAt: new Date().toISOString(),
        stepNumber: params.stepNumber ?? this.currentStepNumber,
        screenshotBase64: params.screenshotBase64,
      });
    }
  }

  public recordStepFailure(params: {
    category: "INTERACTION_FAILURE" | "FORM_ERROR";
    pageUrl: string;
    selector?: string;
    description: string;
    errorDetail: string;
    stepNumber: number;
    screenshotBase64?: string;
  }): void {
    const key = `${params.category}:${params.stepNumber}:${params.selector ?? params.description}`;
    this.signals.set(key, {
      category: params.category,
      severity: params.category === "FORM_ERROR" ? "HIGH" : "MEDIUM",
      key,
      title: `${params.description} failed`,
      pageUrl: params.pageUrl,
      selector: params.selector,
      consoleMessage: params.errorDetail,
      observedAt: new Date().toISOString(),
      stepNumber: params.stepNumber,
      screenshotBase64: params.screenshotBase64,
    });
  }

  public attachScreenshotToStepSignals(stepNumber: number, screenshotBase64: string): void {
    for (const signal of this.signals.values()) {
      if (signal.stepNumber === stepNumber && !signal.screenshotBase64) {
        signal.screenshotBase64 = screenshotBase64;
      }
    }
  }

  public getSignals(): TelemetrySignal[] {
    return Array.from(this.signals.values());
  }

  public getSummary(): TelemetrySummary {
    return {
      consoleErrors: this.consoleErrors,
      consoleWarnings: this.consoleWarnings,
      pageErrors: this.pageErrors,
      failedRequests: this.failedRequests,
      httpErrors: this.httpErrors,
      brokenLinks: this.brokenLinks,
      linksChecked: this.linksChecked,
      loadTimeMs: this.loadTimeMs,
    };
  }

  public toDetectedIssues(fallbackScreenshotBase64?: string): RawDetectedIssue[] {
    return this.getSignals().map((signal) => {
      const repro: string[] = [`Navigate to ${signal.pageUrl}`];
      if (signal.selector) {
        repro.push(`Inspect or interact with element matching selector \`${signal.selector}\``);
      }
      if (signal.requestUrl && signal.requestUrl !== signal.pageUrl) {
        repro.push(`Observe network request to ${signal.requestUrl}`);
      } else if (signal.consoleMessage) {
        repro.push(`Observe browser output: ${signal.consoleMessage.slice(0, 180)}`);
      }

      return {
        stepNumber: signal.stepNumber,
        category: signal.category,
        severity: signal.severity,
        title: signal.title,
        explanation: buildDeterministicExplanation(signal),
        reproductionSteps: repro,
        suggestedFix: buildDeterministicFix(signal),
        evidence: {
          pageUrl: signal.pageUrl,
          selector: signal.selector,
          httpStatus: signal.httpStatus,
          requestUrl: signal.requestUrl,
          consoleMessage: signal.consoleMessage,
          stackTrace: signal.stackTrace,
          screenshotBase64: signal.screenshotBase64 ?? fallbackScreenshotBase64,
          observedAt: signal.observedAt,
        },
      };
    });
  }
}

export function computeHealthScore(params: {
  passedSteps: number;
  failedSteps: number;
  issues: RawDetectedIssue[];
}): number {
  const { passedSteps, failedSteps, issues } = params;
  if (issues.length === 0 && failedSteps === 0) {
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

  return Math.max(0, Math.min(100, 100 - penalty));
}

function shortenUrl(raw: string): string {
  try {
    const parsed = new URL(raw);
    const path = parsed.pathname + (parsed.search ? parsed.search.slice(0, 30) : "");
    return `${parsed.host}${path}`.slice(0, 90);
  } catch {
    return raw.slice(0, 90);
  }
}

function buildDeterministicExplanation(signal: TelemetrySignal): string {
  switch (signal.category) {
    case "PAGE_ERROR":
      return `An uncaught JavaScript exception occurred on ${signal.pageUrl}: ${signal.consoleMessage ?? "Unknown runtime error"}.`;
    case "CONSOLE_ERROR":
      return `The browser logged a console error on ${signal.pageUrl}: ${signal.consoleMessage ?? "Console error"}.`;
    case "NETWORK_ERROR":
      return signal.httpStatus
        ? `A network request to ${signal.requestUrl ?? signal.pageUrl} returned HTTP ${signal.httpStatus}.`
        : `A network request to ${signal.requestUrl ?? signal.pageUrl} failed (${signal.consoleMessage ?? "network failure"}).`;
    case "BROKEN_LINK":
      return signal.httpStatus
        ? `Link destination ${signal.requestUrl ?? ""} returned HTTP ${signal.httpStatus} when verified by the browser worker.`
        : `Link destination ${signal.requestUrl ?? ""} could not be reached (${signal.consoleMessage ?? "connection error"}).`;
    case "FORM_ERROR":
      return `Form interaction failed on ${signal.pageUrl}: ${signal.consoleMessage ?? "Form action failed"}.`;
    case "INTERACTION_FAILURE":
      return `UI interaction failed on ${signal.pageUrl}: ${signal.consoleMessage ?? "Element interaction failed"}.`;
  }
}

function buildDeterministicFix(signal: TelemetrySignal): string {
  switch (signal.category) {
    case "PAGE_ERROR":
      return "Inspect the captured stack trace, add defensive null/type checks around the failing code path, and verify error boundaries.";
    case "CONSOLE_ERROR":
      return "Resolve the underlying runtime or resource error logged to the browser console on this route.";
    case "NETWORK_ERROR":
      return signal.httpStatus && signal.httpStatus >= 500
        ? "Check server logs for the failing endpoint, handle exceptions cleanly, and return a valid response."
        : "Verify the requested URL/route exists, authentication or CORS headers are valid, and parameters match the API contract.";
    case "BROKEN_LINK":
      return "Update the anchor href to a valid route or restore the missing destination page/redirect.";
    case "FORM_ERROR":
      return "Verify form field names, client/server validation handlers, and submit button accessibility/visibility.";
    case "INTERACTION_FAILURE":
      return "Ensure the target element is visible, enabled, and not obscured by overlays or hydration delays.";
  }
}

const THIRD_PARTY_TELEMETRY_HOST_PATTERN =
  /(backtrace\.io|sentry\.io|google-analytics\.com|googletagmanager\.com|segment\.io|segment\.com|mixpanel\.com|amplitude\.com|datadoghq\.com|newrelic\.com|hotjar\.com|clarity\.ms)$/i;

const TELEMETRY_PATH_PATTERN = /\/(telemetry|analytics|metrics|beacon|collect|ingest)\b/i;

export function isThirdPartyTelemetryNoise(
  requestUrl: string,
  status: number,
  targetOrigin?: string
): boolean {
  if (status !== 401 && status !== 403) {
    return false;
  }
  if (!targetOrigin) {
    return false;
  }
  try {
    const parsed = new URL(requestUrl);
    if (parsed.origin === targetOrigin) {
      return false;
    }
    return (
      THIRD_PARTY_TELEMETRY_HOST_PATTERN.test(parsed.hostname) ||
      TELEMETRY_PATH_PATTERN.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}
