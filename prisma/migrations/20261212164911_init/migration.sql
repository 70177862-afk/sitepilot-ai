-- CreateEnum
CREATE TYPE "ViewportPreset" AS ENUM ('DESKTOP', 'MOBILE');

-- CreateEnum
CREATE TYPE "TestDepth" AS ENUM ('SMOKE', 'STANDARD');

-- CreateEnum
CREATE TYPE "RunStatus" AS ENUM ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RunStage" AS ENUM ('INIT', 'INSPECT', 'PLAN', 'EXECUTE', 'ANALYZE', 'REPORT');

-- CreateEnum
CREATE TYPE "StepActionType" AS ENUM ('NAVIGATE', 'INSPECT', 'CLICK', 'FILL', 'SUBMIT', 'CHECK_LINKS', 'ASSERT', 'WAIT');

-- CreateEnum
CREATE TYPE "StepStatus" AS ENUM ('PENDING', 'RUNNING', 'PASSED', 'FAILED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "IssueCategory" AS ENUM ('CONSOLE_ERROR', 'PAGE_ERROR', 'NETWORK_ERROR', 'BROKEN_LINK', 'INTERACTION_FAILURE', 'FORM_ERROR');

-- CreateEnum
CREATE TYPE "IssueSeverity" AS ENUM ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_runs" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "target_url" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "instructions" TEXT,
    "viewport" "ViewportPreset" NOT NULL DEFAULT 'DESKTOP',
    "depth" "TestDepth" NOT NULL DEFAULT 'STANDARD',
    "max_steps" INTEGER NOT NULL DEFAULT 12,
    "status" "RunStatus" NOT NULL DEFAULT 'QUEUED',
    "current_stage" "RunStage" NOT NULL DEFAULT 'INIT',
    "health_score" INTEGER,
    "executive_summary" TEXT,
    "telemetry_summary" JSONB,
    "error_message" TEXT,
    "started_at" TIMESTAMPTZ,
    "completed_at" TIMESTAMPTZ,
    "duration_ms" INTEGER,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "test_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_steps" (
    "id" UUID NOT NULL,
    "run_id" UUID NOT NULL,
    "step_number" INTEGER NOT NULL,
    "action_type" "StepActionType" NOT NULL,
    "description" TEXT NOT NULL,
    "selector" TEXT,
    "url" TEXT,
    "status" "StepStatus" NOT NULL DEFAULT 'PENDING',
    "screenshot_path" TEXT,
    "error_detail" TEXT,
    "duration_ms" INTEGER,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "test_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "detected_issues" (
    "id" UUID NOT NULL,
    "run_id" UUID NOT NULL,
    "step_id" UUID,
    "category" "IssueCategory" NOT NULL,
    "severity" "IssueSeverity" NOT NULL,
    "title" TEXT NOT NULL,
    "explanation" TEXT NOT NULL,
    "reproduction_steps" JSONB NOT NULL,
    "suggested_fix" TEXT NOT NULL,
    "evidence" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "detected_issues_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "test_runs_user_id_created_at_idx" ON "test_runs"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "test_runs_user_id_domain_created_at_idx" ON "test_runs"("user_id", "domain", "created_at" DESC);

-- CreateIndex
CREATE INDEX "test_runs_status_idx" ON "test_runs"("status");

-- CreateIndex
CREATE INDEX "test_steps_run_id_step_number_idx" ON "test_steps"("run_id", "step_number");

-- CreateIndex
CREATE INDEX "detected_issues_run_id_severity_idx" ON "detected_issues"("run_id", "severity");

-- CreateIndex
CREATE INDEX "detected_issues_step_id_idx" ON "detected_issues"("step_id");

-- AddForeignKey
ALTER TABLE "test_runs" ADD CONSTRAINT "test_runs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_steps" ADD CONSTRAINT "test_steps_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "test_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detected_issues" ADD CONSTRAINT "detected_issues_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "test_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detected_issues" ADD CONSTRAINT "detected_issues_step_id_fkey" FOREIGN KEY ("step_id") REFERENCES "test_steps"("id") ON DELETE SET NULL ON UPDATE CASCADE;
