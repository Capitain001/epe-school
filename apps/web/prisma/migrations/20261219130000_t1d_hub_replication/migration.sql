-- CreateTable
CREATE TABLE "public"."ReplicationCursor" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "hubId" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "lastReplicatedSeq" BIGINT NOT NULL DEFAULT 0,
    "lastAckAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReplicationCursor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReplicationCursor_schoolId_idx" ON "public"."ReplicationCursor"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "ReplicationCursor_schoolId_hubId_target_key" ON "public"."ReplicationCursor"("schoolId", "hubId", "target");

-- AddForeignKey
ALTER TABLE "public"."ReplicationCursor" ADD CONSTRAINT "ReplicationCursor_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "public"."School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
