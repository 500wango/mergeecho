-- CreateEnum
CREATE TYPE "BackfillRunStatus" AS ENUM ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED');

-- AlterTable
ALTER TABLE "projects"
  ADD COLUMN "release_stage" TEXT NOT NULL DEFAULT 'general_availability',
  ADD COLUMN "availability_note" TEXT,
  ADD COLUMN "release_limitations" TEXT,
  ADD COLUMN "auto_create_release_drafts" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "change_candidates" ADD COLUMN "claim_evidence" JSONB;

-- AlterTable
ALTER TABLE "changelog_posts" ADD COLUMN "is_auto_generated" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "backfill_runs" (
  "id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "integration_id" TEXT,
  "status" "BackfillRunStatus" NOT NULL DEFAULT 'QUEUED',
  "requested_limit" INTEGER NOT NULL,
  "queued_count" INTEGER NOT NULL DEFAULT 0,
  "completed_count" INTEGER NOT NULL DEFAULT 0,
  "ignored_count" INTEGER NOT NULL DEFAULT 0,
  "failed_count" INTEGER NOT NULL DEFAULT 0,
  "last_error" TEXT,
  "started_at" TIMESTAMP(3),
  "completed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "backfill_runs_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "source_events" ADD COLUMN "backfill_run_id" TEXT;

-- CreateIndex
CREATE INDEX "backfill_runs_project_id_created_at_idx" ON "backfill_runs"("project_id", "created_at");
CREATE INDEX "backfill_runs_integration_id_created_at_idx" ON "backfill_runs"("integration_id", "created_at");
CREATE INDEX "source_events_backfill_run_id_processing_status_idx" ON "source_events"("backfill_run_id", "processing_status");

-- AddForeignKey
ALTER TABLE "backfill_runs" ADD CONSTRAINT "backfill_runs_project_id_fkey"
  FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "backfill_runs" ADD CONSTRAINT "backfill_runs_integration_id_fkey"
  FOREIGN KEY ("integration_id") REFERENCES "repository_integrations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "source_events" ADD CONSTRAINT "source_events_backfill_run_id_fkey"
  FOREIGN KEY ("backfill_run_id") REFERENCES "backfill_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
