import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { getEnv } from "@/lib/env";
import { compactDomSnapshotForPrompt, compactIssuesForPrompt } from "../limits";
import {
  aiWebsiteAnalysisSchema,
  bugAnalysisSchema,
  testPlanSchema,
  type AIWebsiteAnalysis,
  type BugAnalysis,
  type TestPlan,
} from "../schemas";
import type {
  AIProvider,
  BugAnalysisInput,
  PlanGenerationInput,
  WebsiteRunAnalysisInput,
} from "../types";

const TEST_PLAN_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    objective: { type: Type.STRING },
    steps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          stepNumber: { type: Type.INTEGER },
          actionType: {
            type: Type.STRING,
            enum: ["NAVIGATE", "INSPECT", "CLICK", "FILL", "SUBMIT", "CHECK_LINKS", "ASSERT", "WAIT"],
          },
          description: { type: Type.STRING },
          selector: { type: Type.STRING },
          value: { type: Type.STRING },
          expectedText: { type: Type.STRING },
        },
        required: ["stepNumber", "actionType", "description"],
      },
    },
  },
  required: ["objective", "steps"],
};

const BUG_ANALYSIS_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    category: {
      type: Type.STRING,
      enum: [
        "CONSOLE_ERROR",
        "PAGE_ERROR",
        "NETWORK_ERROR",
        "BROKEN_LINK",
        "INTERACTION_FAILURE",
        "FORM_ERROR",
      ],
    },
    severity: { type: Type.STRING, enum: ["CRITICAL", "HIGH", "MEDIUM", "LOW"] },
    title: { type: Type.STRING },
    explanation: { type: Type.STRING },
    reproductionSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
    suggestedFix: { type: Type.STRING },
  },
  required: ["category", "severity", "title", "explanation", "reproductionSteps", "suggestedFix"],
};

const WEBSITE_ANALYSIS_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    overallAssessment: { type: Type.STRING },
    executiveSummary: { type: Type.STRING },
    recommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          priority: { type: Type.STRING, enum: ["HIGH", "MEDIUM", "LOW"] },
          area: { type: Type.STRING },
          recommendation: { type: Type.STRING },
          rationale: { type: Type.STRING },
        },
        required: ["priority", "area", "recommendation", "rationale"],
      },
    },
    issueAnalyses: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          issueIndex: { type: Type.INTEGER },
          category: {
            type: Type.STRING,
            enum: [
              "CONSOLE_ERROR",
              "PAGE_ERROR",
              "NETWORK_ERROR",
              "BROKEN_LINK",
              "INTERACTION_FAILURE",
              "FORM_ERROR",
            ],
          },
          severity: { type: Type.STRING, enum: ["CRITICAL", "HIGH", "MEDIUM", "LOW"] },
          title: { type: Type.STRING },
          explanation: { type: Type.STRING },
          reproductionSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
          suggestedFix: { type: Type.STRING },
        },
        required: [
          "issueIndex",
          "category",
          "severity",
          "title",
          "explanation",
          "reproductionSteps",
          "suggestedFix",
        ],
      },
    },
  },
  required: ["overallAssessment", "executiveSummary", "recommendations", "issueAnalyses"],
};

function isRetryableError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return /\b(429|500|502|503|504|ETIMEDOUT|ECONNRESET|fetch failed|timeout|overloaded)\b/i.test(
    message
  );
}

export class GeminiAIProvider implements AIProvider {
  public readonly name = "gemini";
  public readonly model: string;
  private readonly apiKey?: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;

  constructor(options?: {
    apiKey?: string;
    model?: string;
    timeoutMs?: number;
    maxRetries?: number;
  }) {
    const env = getEnv();
    this.apiKey = options?.apiKey ?? env.GEMINI_API_KEY;
    this.model = options?.model ?? env.GEMINI_MODEL;
    this.timeoutMs = options?.timeoutMs ?? env.AI_REQUEST_TIMEOUT_MS;
    this.maxRetries = options?.maxRetries ?? env.AI_MAX_RETRIES;
  }

  public isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim().length > 0);
  }

  private getClient(): GoogleGenAI {
    if (!this.apiKey || !this.apiKey.trim()) {
      throw new Error(
        "GEMINI_API_KEY is not configured. Set GEMINI_API_KEY in your environment variables."
      );
    }
    return new GoogleGenAI({ apiKey: this.apiKey.trim() });
  }

  private async withRetries<T>(operation: () => Promise<T>): Promise<T> {
    const deadline = Date.now() + 40000;
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      if (Date.now() >= deadline) {
        throw lastError ?? new Error("Gemini request exceeded overall time budget.");
      }
      try {
        return await operation();
      } catch (err) {
        lastError = err;
        if (attempt === this.maxRetries || !isRetryableError(err) || Date.now() >= deadline) {
          throw err;
        }
        const delayMs = Math.min(1500, 400 * Math.pow(2, attempt));
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
    throw lastError;
  }

  public async generateTestPlan(input: PlanGenerationInput): Promise<TestPlan> {
    const client = this.getClient();
    const compactDom = compactDomSnapshotForPrompt(input.domSnapshot);
    const budget = Math.max(1, input.maxSteps - 2);

    const prompt = [
      `Target URL: ${input.targetUrl}`,
      `Viewport: ${input.viewport}`,
      `Depth: ${input.depth}`,
      `Max Planned Steps Allowed: ${budget}`,
      `User Instructions: ${input.instructions?.trim() || "Perform an autonomous functional audit of navigation links, interactive controls, and forms."}`,
      "",
      "Observed DOM Snapshot (JSON):",
      JSON.stringify(compactDom, null, 2),
      "",
      "Return a JSON test plan starting at stepNumber 3.",
      "Rules:",
      "- Use ONLY selectors present in the DOM snapshot above (or standard safe CSS selectors derived directly from it).",
      "- Include CHECK_LINKS when links are present.",
      "- Never invent URLs outside the target origin or propose destructive actions (delete/logout/payment).",
      "- Every CLICK, FILL, or SUBMIT action must include a valid selector.",
    ].join("\n");

    const rawText = await this.withRetries(async () => {
      const response = await client.models.generateContent({
        model: this.model,
        contents: prompt,
        config: {
          systemInstruction:
            "You are SitePilot AI, an expert QA automation planner. Generate concise, deterministic Playwright action steps strictly grounded in the provided DOM snapshot.",
          temperature: 0.15,
          maxOutputTokens: 1600,
          responseMimeType: "application/json",
          responseSchema: TEST_PLAN_RESPONSE_SCHEMA,
          abortSignal: AbortSignal.timeout(this.timeoutMs),
        },
      });

      if (!response.text) {
        throw new Error("Gemini returned an empty test plan response.");
      }
      return response.text;
    });

    const parsedJson = JSON.parse(rawText) as unknown;
    return testPlanSchema.parse(parsedJson);
  }

  public async analyzeWebsiteRun(input: WebsiteRunAnalysisInput): Promise<AIWebsiteAnalysis> {
    const client = this.getClient();
    const compactDom = input.domSnapshot ? compactDomSnapshotForPrompt(input.domSnapshot) : null;
    const compactIssues = compactIssuesForPrompt(input.observedIssues);

    const textPrompt = [
      `Target URL: ${input.targetUrl}`,
      `Viewport: ${input.viewport} | Depth: ${input.depth}`,
      `User Instructions: ${input.instructions?.trim() || "Autonomous website audit"}`,
      `Execution Result: ${input.passedSteps} step(s) passed, ${input.failedSteps} step(s) failed.`,
      "",
      "Executed Steps:",
      ...input.stepSummaries.slice(0, 20),
      "",
      "Telemetry Summary:",
      JSON.stringify(input.telemetrySummary),
      "",
      compactDom ? `DOM Snapshot:\n${JSON.stringify(compactDom)}` : "DOM Snapshot: unavailable",
      "",
      `Verified Observed Issues (${compactIssues.length}):`,
      JSON.stringify(compactIssues, null, 2),
      "",
      "Instructions:",
      "- Strictly ground every finding in the verified telemetry, DOM snapshot, and attached screenshots.",
      "- If Observed Issues is empty ([]), `issueAnalyses` MUST be an empty array []. NEVER invent or hallucinate errors.",
      "- For each observed issue (matching its `issueIndex`), provide a crisp title, severity, plain-English explanation, reproduction steps, and concrete developer fix.",
      "- Provide 1-4 practical, prioritized recommendations grounded in the observed page structure, telemetry, and visual layout.",
    ].join("\n");

    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [{ text: textPrompt }];

    for (const shot of input.screenshots.slice(0, 2)) {
      parts.push({ text: `Screenshot evidence (${shot.label}):` });
      parts.push({
        inlineData: {
          mimeType: "image/png",
          data: shot.base64Png,
        },
      });
    }

    const rawText = await this.withRetries(async () => {
      const response = await client.models.generateContent({
        model: this.model,
        contents: [{ role: "user", parts }],
        config: {
          systemInstruction:
            "You are SitePilot AI, a senior QA and full-stack debugging assistant. Analyze real Playwright browser telemetry and screenshots. Never fabricate defects not supported by evidence.",
          temperature: 0.2,
          maxOutputTokens: 3000,
          responseMimeType: "application/json",
          responseSchema: WEBSITE_ANALYSIS_RESPONSE_SCHEMA,
          abortSignal: AbortSignal.timeout(this.timeoutMs),
        },
      });

      if (!response.text) {
        throw new Error("Gemini returned an empty website analysis response.");
      }
      return response.text;
    });

    const parsedJson = JSON.parse(rawText) as unknown;
    return aiWebsiteAnalysisSchema.parse(parsedJson);
  }

  public async analyzeFailure(input: BugAnalysisInput): Promise<BugAnalysis> {
    const client = this.getClient();

    const prompt = [
      `Target URL: ${input.targetUrl}`,
      `Failure Type: ${input.rawFailureType}`,
      `Executed Steps: ${input.executedStepsSummary.join(" -> ")}`,
      `Captured Evidence: ${JSON.stringify(input.evidence)}`,
      "Explain the root cause and suggest a concrete fix strictly based on this evidence.",
    ].join("\n");

    const rawText = await this.withRetries(async () => {
      const response = await client.models.generateContent({
        model: this.model,
        contents: prompt,
        config: {
          systemInstruction:
            "You are SitePilot AI. Produce a concise, accurate bug analysis strictly from the provided evidence.",
          temperature: 0.2,
          maxOutputTokens: 1000,
          responseMimeType: "application/json",
          responseSchema: BUG_ANALYSIS_RESPONSE_SCHEMA,
          abortSignal: AbortSignal.timeout(this.timeoutMs),
        },
      });

      if (!response.text) {
        throw new Error("Gemini returned an empty failure analysis response.");
      }
      return response.text;
    });

    const parsedJson = JSON.parse(rawText) as unknown;
    return bugAnalysisSchema.parse(parsedJson);
  }

  public async generateExecutiveSummary(input: {
    targetUrl: string;
    totalSteps: number;
    passedSteps: number;
    failedSteps: number;
    issueTitles: string[];
  }): Promise<string> {
    const client = this.getClient();

    const prompt = [
      `Target URL: ${input.targetUrl}`,
      `Steps: ${input.passedSteps}/${input.totalSteps} passed, ${input.failedSteps} failed.`,
      `Verified Issues: ${input.issueTitles.length > 0 ? input.issueTitles.join("; ") : "None"}`,
      "Write a concise 2-3 sentence executive summary strictly reflecting these facts.",
    ].join("\n");

    return this.withRetries(async () => {
      const response = await client.models.generateContent({
        model: this.model,
        contents: prompt,
        config: {
          temperature: 0.2,
          maxOutputTokens: 300,
          abortSignal: AbortSignal.timeout(this.timeoutMs),
        },
      });

      return response.text?.trim() || "Automated test run completed.";
    });
  }
}
