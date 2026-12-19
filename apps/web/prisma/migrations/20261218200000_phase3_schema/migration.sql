-- CreateEnum
CREATE TYPE "ApplicantStatus" AS ENUM ('APPLIED', 'WAITLISTED', 'ADMITTED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "StudentExitReason" AS ENUM ('TRANSFER', 'WITHDRAWAL', 'GRADUATION', 'EXCLUSION', 'OTHER');

-- CreateEnum
CREATE TYPE "JustificationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "SlotExceptionKind" AS ENUM ('CANCELED', 'SUBSTITUTED', 'MOVED');

-- CreateEnum
CREATE TYPE "AnnouncementAudience" AS ENUM ('ALL_GUARDIANS', 'ALL_STAFF', 'CLASSROOM', 'INDIVIDUAL');

-- CreateEnum
CREATE TYPE "DeliveryChannel" AS ENUM ('PUSH', 'SMS', 'EMAIL', 'IN_APP');

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('PENDING', 'SENT', 'FAILED', 'READ');

-- CreateEnum
CREATE TYPE "IncidentSeverity" AS ENUM ('MINOR', 'MAJOR', 'CRITICAL');

-- CreateEnum
CREATE TYPE "SanctionType" AS ENUM ('WARNING', 'DETENTION', 'WRITTEN_WARNING', 'BLAME', 'TEMPORARY_EXCLUSION', 'PERMANENT_EXCLUSION');

-- CreateEnum
CREATE TYPE "GradeStatus" AS ENUM ('GRADED', 'ABSENT', 'EXCUSED', 'NOT_GRADED');

-- CreateEnum
CREATE TYPE "CouncilDistinction" AS ENUM ('HONOR_ROLL', 'ENCOURAGEMENT', 'CONGRATULATIONS', 'WARNING_WORK', 'WARNING_CONDUCT', 'BLAME');

-- CreateEnum
CREATE TYPE "ReportCardStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'REVOKED');

-- CreateEnum
CREATE TYPE "DiscountKind" AS ENUM ('PERCENT', 'FIXED');

-- CreateEnum
CREATE TYPE "PaymentTxStatus" AS ENUM ('RECEIVED', 'MATCHED', 'UNMATCHED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "ImportKind" AS ENUM ('STUDENTS', 'TEACHERS', 'GUARDIANS', 'GRADES');

-- CreateEnum
CREATE TYPE "ImportStatus" AS ENUM ('PREVIEW', 'APPLIED', 'CANCELED');

-- CreateEnum
CREATE TYPE "ImportRowStatus" AS ENUM ('VALID', 'ERROR', 'APPLIED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "EmploymentType" AS ENUM ('PERMANENT', 'CONTRACT', 'VACATAIRE');

-- CreateEnum
CREATE TYPE "NumberSequenceKind" AS ENUM ('RECEIPT', 'MATRICULE');

-- CreateEnum
CREATE TYPE "SyncOutcome" AS ENUM ('APPLIED', 'CONFLICT_SERVER_WINS', 'REJECTED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PermissionResource" ADD VALUE 'APPLICANT';
ALTER TYPE "PermissionResource" ADD VALUE 'DISCIPLINE';
ALTER TYPE "PermissionResource" ADD VALUE 'REPORT_CARD';
ALTER TYPE "PermissionResource" ADD VALUE 'CLASS_COUNCIL';
ALTER TYPE "PermissionResource" ADD VALUE 'IMPORT';
ALTER TYPE "PermissionResource" ADD VALUE 'ANNOUNCEMENT';
ALTER TYPE "PermissionResource" ADD VALUE 'DISCOUNT';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "Resource" ADD VALUE 'ATTENDANCE_JUSTIFICATION';
ALTER TYPE "Resource" ADD VALUE 'DISCIPLINE_INCIDENT';
ALTER TYPE "Resource" ADD VALUE 'APPLICANT';

-- DropForeignKey
ALTER TABLE "Payment" DROP CONSTRAINT "Payment_studentFeeId_schoolId_fkey";

-- DropForeignKey
ALTER TABLE "Teacher" DROP CONSTRAINT "Teacher_userId_fkey";

-- DropForeignKey
ALTER TABLE "Guardian" DROP CONSTRAINT "Guardian_userId_fkey";

-- DropIndex
DROP INDEX "Payment_studentFeeId_idx";

-- AlterTable
ALTER TABLE "TimetableSlot" DROP COLUMN "endTime",
DROP COLUMN "startTime",
ADD COLUMN     "periodId" UUID NOT NULL;

-- AlterTable
ALTER TABLE "Grade" ADD COLUMN     "status" "GradeStatus" NOT NULL DEFAULT 'GRADED',
ALTER COLUMN "score" DROP NOT NULL;

-- AlterTable
ALTER TABLE "StudentFee" ADD COLUMN     "discountPolicyId" UUID;

-- AlterTable
ALTER TABLE "Payment" DROP COLUMN "studentFeeId";

-- AlterTable
ALTER TABLE "Teacher" ADD COLUMN     "employmentType" "EmploymentType",
ADD COLUMN     "hireDate" DATE;

-- AlterTable
ALTER TABLE "Student" DROP COLUMN "emergencyContact",
DROP COLUMN "medicalInfo";

-- AlterTable
ALTER TABLE "GuardianStudent" ADD COLUMN     "canPickUp" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "hasLegalCustody" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "isFinancialResponsible" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "nationality" TEXT;

-- CreateTable
CREATE TABLE "Applicant" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "academicYearId" UUID NOT NULL,
    "gradeLevelId" UUID NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "sex" "Sex",
    "dateOfBirth" DATE,
    "guardianName" TEXT,
    "guardianPhone" TEXT,
    "status" "ApplicantStatus" NOT NULL DEFAULT 'APPLIED',
    "decidedAt" TIMESTAMP(3),
    "decisionNote" TEXT,
    "studentId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Applicant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentExit" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "reason" "StudentExitReason" NOT NULL,
    "exitDate" DATE NOT NULL,
    "destinationSchool" TEXT,
    "note" TEXT,
    "recordedById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentExit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TimePeriod" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "isBreak" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TimePeriod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AbsenceJustification" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "enrollmentId" UUID NOT NULL,
    "fromDate" DATE NOT NULL,
    "toDate" DATE NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "JustificationStatus" NOT NULL DEFAULT 'PENDING',
    "submittedById" UUID NOT NULL,
    "reviewedById" UUID,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AbsenceJustification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SlotException" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "slotId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "kind" "SlotExceptionKind" NOT NULL,
    "substituteTeacherId" UUID,
    "roomId" UUID,
    "periodId" UUID,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SlotException_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LessonLog" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "slotId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "content" TEXT NOT NULL,
    "homework" TEXT,
    "dueDate" DATE,
    "authorId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LessonLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Announcement" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "audience" "AnnouncementAudience" NOT NULL,
    "classroomId" UUID,
    "publishedAt" TIMESTAMP(3),
    "authorId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Announcement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnnouncementDelivery" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "announcementId" UUID NOT NULL,
    "recipientId" UUID NOT NULL,
    "channel" "DeliveryChannel" NOT NULL,
    "status" "DeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "sentAt" TIMESTAMP(3),
    "readAt" TIMESTAMP(3),

    CONSTRAINT "AnnouncementDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DisciplineIncident" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "enrollmentId" UUID NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "category" TEXT NOT NULL,
    "severity" "IncidentSeverity" NOT NULL,
    "description" TEXT NOT NULL,
    "reportedById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "DisciplineIncident_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DisciplineSanction" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "incidentId" UUID NOT NULL,
    "type" "SanctionType" NOT NULL,
    "startDate" DATE,
    "endDate" DATE,
    "note" TEXT,
    "notifiedGuardianAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DisciplineSanction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GradingScale" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "cycleId" UUID,
    "name" TEXT NOT NULL,
    "maxScore" DOUBLE PRECISION NOT NULL DEFAULT 20,
    "passMark" DOUBLE PRECISION NOT NULL DEFAULT 10,
    "honors" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GradingScale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubjectAppreciation" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "enrollmentId" UUID NOT NULL,
    "subjectId" UUID NOT NULL,
    "termId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubjectAppreciation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClassCouncil" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "classroomId" UUID NOT NULL,
    "termId" UUID NOT NULL,
    "heldAt" TIMESTAMP(3),
    "isClosed" BOOLEAN NOT NULL DEFAULT false,
    "minutes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClassCouncil_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CouncilDecision" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "councilId" UUID NOT NULL,
    "enrollmentId" UUID NOT NULL,
    "distinction" "CouncilDistinction",
    "appreciation" TEXT,

    CONSTRAINT "CouncilDecision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReportCard" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "enrollmentId" UUID NOT NULL,
    "termId" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" "ReportCardStatus" NOT NULL DEFAULT 'DRAFT',
    "data" JSONB NOT NULL,
    "pdfPath" TEXT,
    "publishedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "revokeReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReportCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FeeInstallment" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "studentFeeId" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "dueDate" DATE NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FeeInstallment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentAllocation" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "paymentId" UUID NOT NULL,
    "studentFeeId" UUID NOT NULL,
    "installmentId" UUID,
    "amount" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscountPolicy" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "DiscountKind" NOT NULL,
    "value" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "DiscountPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentTransaction" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "providerRef" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "payerPhone" TEXT,
    "status" "PaymentTxStatus" NOT NULL DEFAULT 'RECEIVED',
    "receivedAt" TIMESTAMP(3) NOT NULL,
    "rawPayload" JSONB,
    "matchedPaymentId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportBatch" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "kind" "ImportKind" NOT NULL,
    "fileName" TEXT NOT NULL,
    "status" "ImportStatus" NOT NULL DEFAULT 'PREVIEW',
    "totalRows" INTEGER NOT NULL DEFAULT 0,
    "validRows" INTEGER NOT NULL DEFAULT 0,
    "errorRows" INTEGER NOT NULL DEFAULT 0,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "appliedAt" TIMESTAMP(3),

    CONSTRAINT "ImportBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportRow" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "rowNumber" INTEGER NOT NULL,
    "data" JSONB NOT NULL,
    "status" "ImportRowStatus" NOT NULL,
    "errors" JSONB,
    "createdId" UUID,

    CONSTRAINT "ImportRow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentInfo" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "previousSchoolName" TEXT,
    "previousLevel" TEXT,
    "previousAverage" DECIMAL(4,2),
    "medicalInfo" JSONB,
    "nationalId" TEXT,

    CONSTRAINT "StudentInfo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NumberRange" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "sequence" "NumberSequenceKind" NOT NULL,
    "deviceId" TEXT NOT NULL,
    "fromValue" INTEGER NOT NULL,
    "toValue" INTEGER NOT NULL,
    "nextValue" INTEGER NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NumberRange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyncReceipt" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "deviceId" TEXT NOT NULL,
    "clientMutationId" UUID NOT NULL,
    "resource" TEXT NOT NULL,
    "outcome" "SyncOutcome" NOT NULL,
    "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SyncReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contact" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,

    CONSTRAINT "Contact_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Applicant_studentId_key" ON "Applicant"("studentId");

-- CreateIndex
CREATE INDEX "Applicant_schoolId_academicYearId_status_idx" ON "Applicant"("schoolId", "academicYearId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Applicant_id_schoolId_key" ON "Applicant"("id", "schoolId");

-- CreateIndex
CREATE INDEX "StudentExit_schoolId_exitDate_idx" ON "StudentExit"("schoolId", "exitDate");

-- CreateIndex
CREATE INDEX "StudentExit_studentId_idx" ON "StudentExit"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "TimePeriod_schoolId_order_key" ON "TimePeriod"("schoolId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "TimePeriod_schoolId_label_key" ON "TimePeriod"("schoolId", "label");

-- CreateIndex
CREATE UNIQUE INDEX "TimePeriod_id_schoolId_key" ON "TimePeriod"("id", "schoolId");

-- CreateIndex
CREATE INDEX "AbsenceJustification_schoolId_status_idx" ON "AbsenceJustification"("schoolId", "status");

-- CreateIndex
CREATE INDEX "AbsenceJustification_enrollmentId_fromDate_idx" ON "AbsenceJustification"("enrollmentId", "fromDate");

-- CreateIndex
CREATE UNIQUE INDEX "AbsenceJustification_id_schoolId_key" ON "AbsenceJustification"("id", "schoolId");

-- CreateIndex
CREATE INDEX "SlotException_schoolId_date_idx" ON "SlotException"("schoolId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "SlotException_slotId_date_key" ON "SlotException"("slotId", "date");

-- CreateIndex
CREATE INDEX "LessonLog_schoolId_date_idx" ON "LessonLog"("schoolId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "LessonLog_slotId_date_key" ON "LessonLog"("slotId", "date");

-- CreateIndex
CREATE INDEX "Announcement_schoolId_publishedAt_idx" ON "Announcement"("schoolId", "publishedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Announcement_id_schoolId_key" ON "Announcement"("id", "schoolId");

-- CreateIndex
CREATE INDEX "AnnouncementDelivery_recipientId_status_idx" ON "AnnouncementDelivery"("recipientId", "status");

-- CreateIndex
CREATE INDEX "AnnouncementDelivery_schoolId_status_idx" ON "AnnouncementDelivery"("schoolId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "AnnouncementDelivery_announcementId_recipientId_channel_key" ON "AnnouncementDelivery"("announcementId", "recipientId", "channel");

-- CreateIndex
CREATE INDEX "DisciplineIncident_schoolId_enrollmentId_occurredAt_idx" ON "DisciplineIncident"("schoolId", "enrollmentId", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "DisciplineIncident_id_schoolId_key" ON "DisciplineIncident"("id", "schoolId");

-- CreateIndex
CREATE INDEX "DisciplineSanction_incidentId_idx" ON "DisciplineSanction"("incidentId");

-- CreateIndex
CREATE UNIQUE INDEX "GradingScale_schoolId_name_key" ON "GradingScale"("schoolId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "GradingScale_id_schoolId_key" ON "GradingScale"("id", "schoolId");

-- CreateIndex
CREATE INDEX "SubjectAppreciation_schoolId_termId_idx" ON "SubjectAppreciation"("schoolId", "termId");

-- CreateIndex
CREATE UNIQUE INDEX "SubjectAppreciation_enrollmentId_subjectId_termId_key" ON "SubjectAppreciation"("enrollmentId", "subjectId", "termId");

-- CreateIndex
CREATE INDEX "ClassCouncil_schoolId_termId_idx" ON "ClassCouncil"("schoolId", "termId");

-- CreateIndex
CREATE UNIQUE INDEX "ClassCouncil_classroomId_termId_key" ON "ClassCouncil"("classroomId", "termId");

-- CreateIndex
CREATE UNIQUE INDEX "ClassCouncil_id_schoolId_key" ON "ClassCouncil"("id", "schoolId");

-- CreateIndex
CREATE INDEX "CouncilDecision_enrollmentId_idx" ON "CouncilDecision"("enrollmentId");

-- CreateIndex
CREATE UNIQUE INDEX "CouncilDecision_councilId_enrollmentId_key" ON "CouncilDecision"("councilId", "enrollmentId");

-- CreateIndex
CREATE INDEX "ReportCard_schoolId_status_idx" ON "ReportCard"("schoolId", "status");

-- CreateIndex
CREATE INDEX "ReportCard_enrollmentId_idx" ON "ReportCard"("enrollmentId");

-- CreateIndex
CREATE UNIQUE INDEX "ReportCard_enrollmentId_termId_version_key" ON "ReportCard"("enrollmentId", "termId", "version");

-- CreateIndex
CREATE INDEX "FeeInstallment_schoolId_dueDate_idx" ON "FeeInstallment"("schoolId", "dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "FeeInstallment_studentFeeId_dueDate_key" ON "FeeInstallment"("studentFeeId", "dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "FeeInstallment_id_schoolId_key" ON "FeeInstallment"("id", "schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "FeeInstallment_id_studentFeeId_schoolId_key" ON "FeeInstallment"("id", "studentFeeId", "schoolId");

-- CreateIndex
CREATE INDEX "PaymentAllocation_paymentId_idx" ON "PaymentAllocation"("paymentId");

-- CreateIndex
CREATE INDEX "PaymentAllocation_studentFeeId_idx" ON "PaymentAllocation"("studentFeeId");

-- CreateIndex
CREATE INDEX "PaymentAllocation_installmentId_idx" ON "PaymentAllocation"("installmentId");

-- CreateIndex
CREATE INDEX "PaymentAllocation_schoolId_idx" ON "PaymentAllocation"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "DiscountPolicy_schoolId_name_key" ON "DiscountPolicy"("schoolId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "DiscountPolicy_id_schoolId_key" ON "DiscountPolicy"("id", "schoolId");

-- CreateIndex
CREATE INDEX "PaymentTransaction_schoolId_status_idx" ON "PaymentTransaction"("schoolId", "status");

-- CreateIndex
CREATE INDEX "PaymentTransaction_matchedPaymentId_idx" ON "PaymentTransaction"("matchedPaymentId");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentTransaction_schoolId_provider_providerRef_key" ON "PaymentTransaction"("schoolId", "provider", "providerRef");

-- CreateIndex
CREATE INDEX "ImportBatch_schoolId_kind_status_idx" ON "ImportBatch"("schoolId", "kind", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ImportBatch_id_schoolId_key" ON "ImportBatch"("id", "schoolId");

-- CreateIndex
CREATE INDEX "ImportRow_batchId_status_idx" ON "ImportRow"("batchId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ImportRow_batchId_rowNumber_key" ON "ImportRow"("batchId", "rowNumber");

-- CreateIndex
CREATE UNIQUE INDEX "StudentInfo_studentId_key" ON "StudentInfo"("studentId");

-- CreateIndex
CREATE INDEX "StudentInfo_schoolId_studentId_idx" ON "StudentInfo"("schoolId", "studentId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentInfo_schoolId_nationalId_key" ON "StudentInfo"("schoolId", "nationalId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentInfo_studentId_schoolId_key" ON "StudentInfo"("studentId", "schoolId");

-- CreateIndex
CREATE INDEX "NumberRange_schoolId_sequence_deviceId_idx" ON "NumberRange"("schoolId", "sequence", "deviceId");

-- CreateIndex
CREATE UNIQUE INDEX "NumberRange_schoolId_sequence_fromValue_key" ON "NumberRange"("schoolId", "sequence", "fromValue");

-- CreateIndex
CREATE INDEX "SyncReceipt_schoolId_appliedAt_idx" ON "SyncReceipt"("schoolId", "appliedAt");

-- CreateIndex
CREATE UNIQUE INDEX "SyncReceipt_schoolId_deviceId_clientMutationId_key" ON "SyncReceipt"("schoolId", "deviceId", "clientMutationId");

-- CreateIndex
CREATE INDEX "Contact_schoolId_idx" ON "Contact"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Contact_userId_schoolId_key" ON "Contact"("userId", "schoolId");

-- CreateIndex
CREATE INDEX "TimetableSlot_classroomId_dayOfWeek_periodId_idx" ON "TimetableSlot"("classroomId", "dayOfWeek", "periodId");

-- CreateIndex
CREATE INDEX "TimetableSlot_periodId_idx" ON "TimetableSlot"("periodId");

-- CreateIndex
CREATE INDEX "Payment_schoolId_paidAt_idx" ON "Payment"("schoolId", "paidAt");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_id_schoolId_key" ON "Payment"("id", "schoolId");

-- AddForeignKey
ALTER TABLE "Applicant" ADD CONSTRAINT "Applicant_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Applicant" ADD CONSTRAINT "Applicant_academicYearId_schoolId_fkey" FOREIGN KEY ("academicYearId", "schoolId") REFERENCES "AcademicYear"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Applicant" ADD CONSTRAINT "Applicant_gradeLevelId_schoolId_fkey" FOREIGN KEY ("gradeLevelId", "schoolId") REFERENCES "GradeLevel"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Applicant" ADD CONSTRAINT "Applicant_studentId_schoolId_fkey" FOREIGN KEY ("studentId", "schoolId") REFERENCES "Student"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentExit" ADD CONSTRAINT "StudentExit_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentExit" ADD CONSTRAINT "StudentExit_studentId_schoolId_fkey" FOREIGN KEY ("studentId", "schoolId") REFERENCES "Student"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentExit" ADD CONSTRAINT "StudentExit_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimePeriod" ADD CONSTRAINT "TimePeriod_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimetableSlot" ADD CONSTRAINT "TimetableSlot_periodId_schoolId_fkey" FOREIGN KEY ("periodId", "schoolId") REFERENCES "TimePeriod"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbsenceJustification" ADD CONSTRAINT "AbsenceJustification_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbsenceJustification" ADD CONSTRAINT "AbsenceJustification_enrollmentId_schoolId_fkey" FOREIGN KEY ("enrollmentId", "schoolId") REFERENCES "Enrollment"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbsenceJustification" ADD CONSTRAINT "AbsenceJustification_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbsenceJustification" ADD CONSTRAINT "AbsenceJustification_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlotException" ADD CONSTRAINT "SlotException_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlotException" ADD CONSTRAINT "SlotException_slotId_schoolId_fkey" FOREIGN KEY ("slotId", "schoolId") REFERENCES "TimetableSlot"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlotException" ADD CONSTRAINT "SlotException_substituteTeacherId_schoolId_fkey" FOREIGN KEY ("substituteTeacherId", "schoolId") REFERENCES "Teacher"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlotException" ADD CONSTRAINT "SlotException_roomId_schoolId_fkey" FOREIGN KEY ("roomId", "schoolId") REFERENCES "Room"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlotException" ADD CONSTRAINT "SlotException_periodId_schoolId_fkey" FOREIGN KEY ("periodId", "schoolId") REFERENCES "TimePeriod"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LessonLog" ADD CONSTRAINT "LessonLog_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LessonLog" ADD CONSTRAINT "LessonLog_slotId_schoolId_fkey" FOREIGN KEY ("slotId", "schoolId") REFERENCES "TimetableSlot"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LessonLog" ADD CONSTRAINT "LessonLog_authorId_schoolId_fkey" FOREIGN KEY ("authorId", "schoolId") REFERENCES "Teacher"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Announcement" ADD CONSTRAINT "Announcement_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Announcement" ADD CONSTRAINT "Announcement_classroomId_schoolId_fkey" FOREIGN KEY ("classroomId", "schoolId") REFERENCES "Classroom"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Announcement" ADD CONSTRAINT "Announcement_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnnouncementDelivery" ADD CONSTRAINT "AnnouncementDelivery_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnnouncementDelivery" ADD CONSTRAINT "AnnouncementDelivery_announcementId_schoolId_fkey" FOREIGN KEY ("announcementId", "schoolId") REFERENCES "Announcement"("id", "schoolId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnnouncementDelivery" ADD CONSTRAINT "AnnouncementDelivery_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisciplineIncident" ADD CONSTRAINT "DisciplineIncident_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisciplineIncident" ADD CONSTRAINT "DisciplineIncident_enrollmentId_schoolId_fkey" FOREIGN KEY ("enrollmentId", "schoolId") REFERENCES "Enrollment"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisciplineIncident" ADD CONSTRAINT "DisciplineIncident_reportedById_fkey" FOREIGN KEY ("reportedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisciplineSanction" ADD CONSTRAINT "DisciplineSanction_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisciplineSanction" ADD CONSTRAINT "DisciplineSanction_incidentId_schoolId_fkey" FOREIGN KEY ("incidentId", "schoolId") REFERENCES "DisciplineIncident"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GradingScale" ADD CONSTRAINT "GradingScale_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GradingScale" ADD CONSTRAINT "GradingScale_cycleId_schoolId_fkey" FOREIGN KEY ("cycleId", "schoolId") REFERENCES "Cycle"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubjectAppreciation" ADD CONSTRAINT "SubjectAppreciation_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubjectAppreciation" ADD CONSTRAINT "SubjectAppreciation_enrollmentId_schoolId_fkey" FOREIGN KEY ("enrollmentId", "schoolId") REFERENCES "Enrollment"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubjectAppreciation" ADD CONSTRAINT "SubjectAppreciation_subjectId_schoolId_fkey" FOREIGN KEY ("subjectId", "schoolId") REFERENCES "Subject"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubjectAppreciation" ADD CONSTRAINT "SubjectAppreciation_termId_schoolId_fkey" FOREIGN KEY ("termId", "schoolId") REFERENCES "Term"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubjectAppreciation" ADD CONSTRAINT "SubjectAppreciation_authorId_schoolId_fkey" FOREIGN KEY ("authorId", "schoolId") REFERENCES "Teacher"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassCouncil" ADD CONSTRAINT "ClassCouncil_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassCouncil" ADD CONSTRAINT "ClassCouncil_classroomId_schoolId_fkey" FOREIGN KEY ("classroomId", "schoolId") REFERENCES "Classroom"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassCouncil" ADD CONSTRAINT "ClassCouncil_termId_schoolId_fkey" FOREIGN KEY ("termId", "schoolId") REFERENCES "Term"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CouncilDecision" ADD CONSTRAINT "CouncilDecision_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CouncilDecision" ADD CONSTRAINT "CouncilDecision_councilId_schoolId_fkey" FOREIGN KEY ("councilId", "schoolId") REFERENCES "ClassCouncil"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CouncilDecision" ADD CONSTRAINT "CouncilDecision_enrollmentId_schoolId_fkey" FOREIGN KEY ("enrollmentId", "schoolId") REFERENCES "Enrollment"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportCard" ADD CONSTRAINT "ReportCard_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportCard" ADD CONSTRAINT "ReportCard_enrollmentId_schoolId_fkey" FOREIGN KEY ("enrollmentId", "schoolId") REFERENCES "Enrollment"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportCard" ADD CONSTRAINT "ReportCard_termId_schoolId_fkey" FOREIGN KEY ("termId", "schoolId") REFERENCES "Term"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentFee" ADD CONSTRAINT "StudentFee_discountPolicyId_schoolId_fkey" FOREIGN KEY ("discountPolicyId", "schoolId") REFERENCES "DiscountPolicy"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeeInstallment" ADD CONSTRAINT "FeeInstallment_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeeInstallment" ADD CONSTRAINT "FeeInstallment_studentFeeId_schoolId_fkey" FOREIGN KEY ("studentFeeId", "schoolId") REFERENCES "StudentFee"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentAllocation" ADD CONSTRAINT "PaymentAllocation_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentAllocation" ADD CONSTRAINT "PaymentAllocation_paymentId_schoolId_fkey" FOREIGN KEY ("paymentId", "schoolId") REFERENCES "Payment"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentAllocation" ADD CONSTRAINT "PaymentAllocation_studentFeeId_schoolId_fkey" FOREIGN KEY ("studentFeeId", "schoolId") REFERENCES "StudentFee"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentAllocation" ADD CONSTRAINT "PaymentAllocation_installmentId_studentFeeId_schoolId_fkey" FOREIGN KEY ("installmentId", "studentFeeId", "schoolId") REFERENCES "FeeInstallment"("id", "studentFeeId", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscountPolicy" ADD CONSTRAINT "DiscountPolicy_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentTransaction" ADD CONSTRAINT "PaymentTransaction_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentTransaction" ADD CONSTRAINT "PaymentTransaction_matchedPaymentId_schoolId_fkey" FOREIGN KEY ("matchedPaymentId", "schoolId") REFERENCES "Payment"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportBatch" ADD CONSTRAINT "ImportBatch_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportBatch" ADD CONSTRAINT "ImportBatch_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportRow" ADD CONSTRAINT "ImportRow_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportRow" ADD CONSTRAINT "ImportRow_batchId_schoolId_fkey" FOREIGN KEY ("batchId", "schoolId") REFERENCES "ImportBatch"("id", "schoolId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Teacher" ADD CONSTRAINT "Teacher_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentInfo" ADD CONSTRAINT "StudentInfo_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentInfo" ADD CONSTRAINT "StudentInfo_studentId_schoolId_fkey" FOREIGN KEY ("studentId", "schoolId") REFERENCES "Student"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Guardian" ADD CONSTRAINT "Guardian_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NumberRange" ADD CONSTRAINT "NumberRange_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SyncReceipt" ADD CONSTRAINT "SyncReceipt_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

