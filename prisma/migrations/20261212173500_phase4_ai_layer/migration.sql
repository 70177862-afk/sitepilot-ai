-- AlterTable
ALTER TABLE "test_runs" ADD COLUMN     "ai_analysis" JSONB,
ADD COLUMN     "ai_model" TEXT,
ADD COLUMN     "ai_plan" JSONB,
ADD COLUMN     "ai_provider" TEXT;

