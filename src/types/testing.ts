export type ViewportPreset = "DESKTOP" | "MOBILE";
export type TestDepth = "SMOKE" | "STANDARD";
export type RunStatus = "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED" | "CANCELLED";
export type RunStage = "INIT" | "INSPECT" | "PLAN" | "EXECUTE" | "ANALYZE" | "REPORT";
export type StepActionType =
  | "NAVIGATE"
  | "INSPECT"
  | "CLICK"
  | "FILL"
  | "SUBMIT"
  | "CHECK_LINKS"
  | "ASSERT"
  | "WAIT";
export type StepStatus = "PENDING" | "RUNNING" | "PASSED" | "FAILED" | "SKIPPED";
export type IssueCategory =
  | "CONSOLE_ERROR"
  | "PAGE_ERROR"
  | "NETWORK_ERROR"
  | "BROKEN_LINK"
  | "INTERACTION_FAILURE"
  | "FORM_ERROR";
export type IssueSeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";

export interface InteractiveElementSnapshot {
  tag: string;
  role?: string;
  text?: string;
  href?: string;
  type?: string;
  name?: string;
  placeholder?: string;
  ariaLabel?: string;
  selector: string;
}

export interface ResponsiveViewportCheck {
  preset: "DESKTOP" | "TABLET" | "MOBILE";
  width: number;
  height: number;
  horizontalOverflowPx: number;
  brokenImagesCount: number;
  passed: boolean;
}

export interface PageAuditMetrics {
  titleLength: number;
  hasMetaDescription: boolean;
  hasCanonical: boolean;
  robotsMeta?: string | null;
  structuredDataCount?: number;
  headingOrderValid?: boolean;
  h1Count: number;
  htmlLang: string | null;
  totalImages: number;
  imagesMissingAlt: number;
  brokenImagesCount?: number;
  unlabeledButtons: number;
  unlabeledInputs?: number;
  hasMainLandmark?: boolean;
  focusableInteractiveCount?: number;
  hasViewportMeta: boolean;
  horizontalOverflowPx: number;
  viewportWidth: number;
  domContentLoadedMs: number | null;
  transferSizeKb: number | null;
  lcpMs?: number | null;
  clsScore?: number | null;
  responsiveChecks?: ResponsiveViewportCheck[];
}

export interface AuditCoverageSummary {
  passedChecks: number;
  failedChecks: number;
  skippedChecks: number;
  unavailableChecks: number;
  notApplicableChecks?: number;
}

export interface DomSnapshot {
  url: string;
  title: string;
  headings: string[];
  links: InteractiveElementSnapshot[];
  buttons: InteractiveElementSnapshot[];
  inputs: InteractiveElementSnapshot[];
  formsCount: number;
  visibleTextExcerpt?: string;
  auditMetrics?: PageAuditMetrics;
  capturedAt: string;
}

export interface FailureEvidence {
  pageUrl: string;
  selector?: string;
  httpStatus?: number;
  requestUrl?: string;
  consoleMessage?: string;
  stackTrace?: string;
  screenshotPath?: string;
  observedAt: string;
}

export interface TelemetrySummary {
  consoleErrors: number;
  consoleWarnings: number;
  pageErrors: number;
  failedRequests: number;
  httpErrors: number;
  brokenLinks: number;
  linksChecked: number;
  linksDiscovered?: number;
  linksSkipped?: number;
  internalLinksChecked?: number;
  externalLinksChecked?: number;
  loadTimeMs: number | null;
  auditMetrics?: PageAuditMetrics;
  auditCoverage?: AuditCoverageSummary;
}

export interface PlannedAction {
  stepNumber: number;
  actionType: StepActionType;
  description: string;
  selector?: string;
  value?: string;
  expectedText?: string;
}

export interface WorkerJobRequest {
  runId: string;
  targetUrl: string;
  instructions?: string;
  viewport: ViewportPreset;
  depth: TestDepth;
  maxSteps: number;
  callbackUrl: string;
  planCallbackUrl?: string;
  plannedSteps?: PlannedAction[];
}

export interface AIRecommendation {
  priority: "HIGH" | "MEDIUM" | "LOW";
  area: string;
  recommendation: string;
  rationale: string;
}

export interface StoredAIAnalysis {
  provider: string;
  model: string;
  source: "ai" | "fallback";
  overallAssessment: string;
  recommendations: AIRecommendation[];
  degradedReason?: string;
  analyzedAt: string;
}

export interface StoredAIPlan {
  provider: string;
  model: string;
  source: "ai" | "fallback";
  objective: string;
  steps: PlannedAction[];
  degradedReason?: string;
  plannedAt: string;
}

export interface RawDetectedIssuePayload {
  stepNumber?: number;
  category: IssueCategory;
  severity: IssueSeverity;
  title: string;
  explanation: string;
  reproductionSteps: string[];
  suggestedFix: string;
  evidence: FailureEvidence & {
    screenshotBase64?: string;
  };
}

export type WorkerCallbackEvent =
  | {
      type: "run:started";
      runId: string;
      workerJobId: string;
      timestamp: string;
    }
  | {
      type: "run:stage";
      runId: string;
      stage: RunStage;
      domSnapshot?: DomSnapshot;
      timestamp: string;
    }
  | {
      type: "step:update";
      runId: string;
      stepNumber: number;
      actionType: StepActionType;
      description: string;
      selector?: string;
      url?: string;
      status: StepStatus;
      durationMs?: number;
      errorDetail?: string;
      screenshotBase64?: string;
      telemetrySummary?: TelemetrySummary;
      timestamp: string;
    }
  | {
      type: "run:completed";
      runId: string;
      healthScore: number;
      executiveSummary: string;
      telemetrySummary: TelemetrySummary;
      issues: RawDetectedIssuePayload[];
      durationMs: number;
      timestamp: string;
    }
  | {
      type: "run:failed";
      runId: string;
      errorMessage: string;
      durationMs: number;
      timestamp: string;
    }
  | {
      type: "run:cancelled";
      runId: string;
      durationMs: number;
      timestamp: string;
    };
