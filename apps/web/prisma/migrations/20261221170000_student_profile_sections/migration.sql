-- AlterTable
ALTER TABLE "public"."StudentInfo"
  ADD COLUMN "confidentialNotes" TEXT,
  ADD COLUMN "documentChecklist" JSONB;

-- AlterTable
ALTER TABLE "public"."GuardianStudent"
  ADD COLUMN "livesWith" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "emergencyOrder" INTEGER;
