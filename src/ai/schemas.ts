import { z } from "zod";

export const plannedStepSchema = z.object({
  stepNumber: z.number().int().min(1),
  actionType: z.enum([
    "NAVIGATE",
    "INSPECT",
    "CLICK",
    "FILL",
    "SUBMIT",
    "CHECK_LINKS",
    "ASSERT",
    "WAIT",
  ]),
  description: z.string().min(1).max(240),
  selector: z.string().max(300).optional(),
  value: z.string().max(500).optional(),
  expectedText: z.string().max(240).optional(),
});

export const testPlanSchema = z.object({
  objective: z.string().min(1).max(400),
  steps: z.array(plannedStepSchema).min(1).max(20),
});

export const bugAnalysisSchema = z.object({
  category: z.enum([
    "CONSOLE_ERROR",
    "PAGE_ERROR",
    "NETWORK_ERROR",
    "BROKEN_LINK",
    "INTERACTION_FAILURE",
    "FORM_ERROR",
  ]),
  severity: z.enum(["CRITICAL", "HIGH", "MEDIUM", "LOW"]),
  title: z.string().min(1).max(160),
  explanation: z.string().min(1).max(2000),
  reproductionSteps: z.array(z.string().min(1).max(300)).min(1).max(10),
  suggestedFix: z.string().min(1).max(2000),
});

export const aiRecommendationSchema = z.object({
  priority: z.enum(["HIGH", "MEDIUM", "LOW"]),
  area: z.string().min(1).max(80),
  recommendation: z.string().min(1).max(400),
  rationale: z.string().min(1).max(600),
});

export const aiWebsiteAnalysisSchema = z.object({
  overallAssessment: z.string().min(1).max(2000),
  executiveSummary: z.string().min(1).max(1200),
  recommendations: z.array(aiRecommendationSchema).max(6),
  issueAnalyses: z
    .array(
      bugAnalysisSchema.extend({
        issueIndex: z.number().int().min(0),
      })
    )
    .max(30),
});

export type PlannedStep = z.infer<typeof plannedStepSchema>;
export type TestPlan = z.infer<typeof testPlanSchema>;
export type BugAnalysis = z.infer<typeof bugAnalysisSchema>;
export type AIRecommendationOutput = z.infer<typeof aiRecommendationSchema>;
export type AIWebsiteAnalysis = z.infer<typeof aiWebsiteAnalysisSchema>;
