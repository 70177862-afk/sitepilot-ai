-- AlterTable
ALTER TABLE "test_runs" ADD COLUMN     "dom_snapshot" JSONB,
ADD COLUMN     "last_event_at" TIMESTAMPTZ,
ADD COLUMN     "worker_job_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "test_steps_run_id_step_number_key" ON "test_steps"("run_id", "step_number");
