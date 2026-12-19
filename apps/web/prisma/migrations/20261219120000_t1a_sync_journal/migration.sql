-- CreateEnum
CREATE TYPE "public"."SyncChangeOp" AS ENUM ('UPSERT', 'DELETE');

-- CreateTable
CREATE TABLE "public"."SyncCursor" (
    "schoolId" UUID NOT NULL,
    "lastSeq" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "SyncCursor_pkey" PRIMARY KEY ("schoolId")
);

-- CreateTable
CREATE TABLE "public"."SyncChange" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" UUID NOT NULL,
    "seq" BIGINT NOT NULL,
    "op" "public"."SyncChangeOp" NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SyncChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SyncChange_schoolId_seq_idx" ON "public"."SyncChange"("schoolId", "seq");

-- CreateIndex
CREATE UNIQUE INDEX "SyncChange_schoolId_entity_entityId_key" ON "public"."SyncChange"("schoolId", "entity", "entityId");

-- AddForeignKey
ALTER TABLE "public"."SyncCursor" ADD CONSTRAINT "SyncCursor_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "public"."School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."SyncChange" ADD CONSTRAINT "SyncChange_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "public"."School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
