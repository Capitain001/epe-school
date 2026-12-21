-- CreateEnum
CREATE TYPE "public"."EnrollmentMovementType" AS ENUM ('NEW_ENROLLMENT', 'TRANSFER_IN', 'READMISSION', 'RE_ENROLLMENT', 'PROMOTION', 'REPEAT');

-- AlterTable
ALTER TABLE "public"."Enrollment" ADD COLUMN "movementType" "public"."EnrollmentMovementType" NOT NULL DEFAULT 'NEW_ENROLLMENT';

