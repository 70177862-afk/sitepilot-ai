import { getEnv } from "@/lib/env";
import { GeminiAIProvider } from "./providers/gemini";
import type { AIProvider } from "./types";

/**
 * Factory returning the configured AIProvider implementation.
 * Defaults to Google Gemini; extend the switch statement to support additional providers.
 */
export function getAIProvider(): AIProvider {
  const env = getEnv();

  switch (env.AI_PROVIDER) {
    case "gemini":
      return new GeminiAIProvider();
    default: {
      const exhaustiveCheck: never = env.AI_PROVIDER;
      throw new Error(`Unsupported AI_PROVIDER: ${String(exhaustiveCheck)}`);
    }
  }
}

export { analyzeCompletedRunWithAI, generateValidatedPlanForRun } from "./service";
export { buildFallbackTestPlan, validateAndSanitizeTestPlan } from "./plan-validator";
export type {
  AIProvider,
  BugAnalysisInput,
  PlanGenerationInput,
  ScreenshotAttachment,
  WebsiteRunAnalysisInput,
} from "./types";
export {
  aiRecommendationSchema,
  aiWebsiteAnalysisSchema,
  bugAnalysisSchema,
  plannedStepSchema,
  testPlanSchema,
} from "./schemas";
export type {
  AIRecommendationOutput,
  AIWebsiteAnalysis,
  BugAnalysis,
  PlannedStep,
  TestPlan,
} from "./schemas";
