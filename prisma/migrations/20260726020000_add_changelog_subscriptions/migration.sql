-- CreateTable
CREATE TABLE "changelog_subscribers" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "verified_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "changelog_subscribers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "changelog_email_deliveries" (
    "id" TEXT NOT NULL,
    "subscriber_id" TEXT NOT NULL,
    "post_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "error_message" TEXT,
    "sent_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "changelog_email_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "changelog_subscribers_project_id_email_key" ON "changelog_subscribers"("project_id", "email");
CREATE INDEX "changelog_subscribers_project_id_status_idx" ON "changelog_subscribers"("project_id", "status");
CREATE UNIQUE INDEX "changelog_email_deliveries_subscriber_id_post_id_key" ON "changelog_email_deliveries"("subscriber_id", "post_id");
CREATE INDEX "changelog_email_deliveries_post_id_status_idx" ON "changelog_email_deliveries"("post_id", "status");

-- AddForeignKey
ALTER TABLE "changelog_subscribers" ADD CONSTRAINT "changelog_subscribers_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "changelog_email_deliveries" ADD CONSTRAINT "changelog_email_deliveries_subscriber_id_fkey" FOREIGN KEY ("subscriber_id") REFERENCES "changelog_subscribers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "changelog_email_deliveries" ADD CONSTRAINT "changelog_email_deliveries_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "changelog_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
