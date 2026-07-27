-- CreateEnum
CREATE TYPE "RepositorySourceMode" AS ENUM ('PR_MERGES', 'DIRECT_COMMITS');

-- AlterEnum
ALTER TYPE "SourceEventType" ADD VALUE 'COMMIT';

-- AlterTable
ALTER TABLE "repository_integrations"
  ADD COLUMN "source_mode" "RepositorySourceMode" NOT NULL DEFAULT 'PR_MERGES';

ALTER TABLE "source_events"
  ADD COLUMN "commit_sha" TEXT;

-- CreateIndex
CREATE INDEX "source_events_project_id_commit_sha_idx" ON "source_events"("project_id", "commit_sha");
