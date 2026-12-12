import type {
  DomSnapshot,
  FailureEvidence,
  RawDetectedIssuePayload,
  TelemetrySummary,
  TestDepth,
  ViewportPreset,
} from "@/types/testing";
import type { AIWebsiteAnalysis, BugAnalysis, TestPlan } from "./schemas";

export interface ScreenshotAttachment {
  label: string;
  base64Png: string;
}

export interface PlanGenerationInput {
  targetUrl: string;
  instructions?: string;
  viewport: ViewportPreset;
  depth: TestDepth;
  maxSteps: number;
  domSnapshot: DomSnapshot;
}

export interface BugAnalysisInput {
  targetUrl: string;
  rawFailureType: string;
  executedStepsSummary: string[];
  evidence: FailureEvidence;
}

export interface WebsiteRunAnalysisInput {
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
  screenshots: ScreenshotAttachment[];
}

/**
 * Modular AI provider contract.
 * Initial implementation uses Google Gemini; additional providers (OpenAI, Anthropic, etc.)
 * can implement this interface and register in `src/ai/index.ts`.
 */
export interface AIProvider {
  readonly name: string;
  readonly model: string;
  isConfigured(): boolean;
  generateTestPlan(input: PlanGenerationInput): Promise<TestPlan>;
  analyzeWebsiteRun(input: WebsiteRunAnalysisInput): Promise<AIWebsiteAnalysis>;
  analyzeFailure(input: BugAnalysisInput): Promise<BugAnalysis>;
  generateExecutiveSummary(input: {
    targetUrl: string;
    totalSteps: number;
    passedSteps: number;
    failedSteps: number;
    issueTitles: string[];
  }): Promise<string>;
}
