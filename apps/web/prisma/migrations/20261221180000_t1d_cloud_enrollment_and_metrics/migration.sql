-- CreateEnum
CREATE TYPE "public"."HubEnrollmentStatus" AS ENUM ('PENDING', 'ACTIVE', 'REVOKED');

-- CreateTable
CREATE TABLE "public"."HubEnrollmentCode" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "codeHash" TEXT NOT NULL,
    "createdById" UUID NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HubEnrollmentCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."HubEnrollment" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "schoolId" UUID NOT NULL,
    "hubId" TEXT NOT NULL,
    "publicKeyHex" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "shortCode" TEXT NOT NULL,
    "status" "public"."HubEnrollmentStatus" NOT NULL DEFAULT 'PENDING',
    "enrolledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HubEnrollment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."SchoolMetricsSnapshot" (
    "schoolId" UUID NOT NULL,
    "hubId" TEXT NOT NULL,
    "activeEnrollments" INTEGER NOT NULL,
    "totalReceiptsCents" BIGINT NOT NULL,
    "totalUnpaidCents" BIGINT NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SchoolMetricsSnapshot_pkey" PRIMARY KEY ("schoolId")
);

-- CreateIndex
CREATE UNIQUE INDEX "HubEnrollmentCode_codeHash_key" ON "public"."HubEnrollmentCode"("codeHash");

-- CreateIndex
CREATE INDEX "HubEnrollmentCode_schoolId_idx" ON "public"."HubEnrollmentCode"("schoolId");

-- CreateIndex
CREATE INDEX "HubEnrollment_schoolId_status_idx" ON "public"."HubEnrollment"("schoolId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "HubEnrollment_schoolId_hubId_key" ON "public"."HubEnrollment"("schoolId", "hubId");

-- AddForeignKey
ALTER TABLE "public"."HubEnrollmentCode" ADD CONSTRAINT "HubEnrollmentCode_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "public"."School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."HubEnrollment" ADD CONSTRAINT "HubEnrollment_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "public"."School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."SchoolMetricsSnapshot" ADD CONSTRAINT "SchoolMetricsSnapshot_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "public"."School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
