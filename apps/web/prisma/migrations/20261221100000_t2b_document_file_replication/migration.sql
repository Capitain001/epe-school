-- CreateTable
CREATE TABLE "public"."DocumentFileReplication" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "documentId" UUID NOT NULL,
    "target" TEXT NOT NULL,
    "contentSha256" TEXT NOT NULL,
    "replicatedAt" TIMESTAMP(3),
    "failures" INTEGER NOT NULL DEFAULT 0,
    "lastAttemptAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentFileReplication_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DocumentFileReplication_schoolId_idx" ON "public"."DocumentFileReplication"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentFileReplication_documentId_target_key" ON "public"."DocumentFileReplication"("documentId", "target");

-- AddForeignKey
ALTER TABLE "public"."DocumentFileReplication" ADD CONSTRAINT "DocumentFileReplication_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "public"."School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
