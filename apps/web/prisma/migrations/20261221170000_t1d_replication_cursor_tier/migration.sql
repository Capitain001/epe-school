-- DropIndex
DROP INDEX "public"."ReplicationCursor_schoolId_hubId_target_key";

-- AlterTable
ALTER TABLE "public"."ReplicationCursor" ADD COLUMN "tier" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE UNIQUE INDEX "ReplicationCursor_schoolId_hubId_target_tier_key" ON "public"."ReplicationCursor"("schoolId", "hubId", "target", "tier");
