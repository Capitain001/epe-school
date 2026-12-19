import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'

const applicantSelect = {
  id: true,
  academicYearId: true,
  gradeLevelId: true,
  firstName: true,
  lastName: true,
  sex: true,
  dateOfBirth: true,
  guardianName: true,
  guardianPhone: true,
  status: true,
  decidedAt: true,
  decisionNote: true,
  studentId: true,
  createdAt: true,
  gradeLevel: { select: { id: true, name: true } },
  academicYear: { select: { id: true, name: true } },
} as const

export async function getApplicants(schoolId: string, academicYearId?: string) {
  'use cache'
  cacheTag(CACHE.APPLICANT(schoolId))
  cacheLife(CACHE.APPLICANT.life)

  return prisma.applicant.findMany({
    where: { schoolId, ...(academicYearId ? { academicYearId } : {}) },
    select: applicantSelect,
    orderBy: [{ createdAt: 'desc' }],
  })
}

export async function getApplicant(applicantId: string, schoolId: string) {
  'use cache'
  cacheTag(CACHE.APPLICANT(schoolId, applicantId))
  cacheLife(CACHE.APPLICANT.life)

  return prisma.applicant.findFirst({
    where: { id: applicantId, schoolId },
    select: applicantSelect,
  })
}

/** Lecture non cachée dans ou hors transaction pour décider d'une candidature. */
export async function findApplicantForDecision(
  client: Prisma.TransactionClient | typeof prisma,
  applicantId: string,
  schoolId: string,
) {
  return client.applicant.findFirst({
    where: { id: applicantId, schoolId },
    select: {
      id: true,
      academicYearId: true,
      gradeLevelId: true,
      firstName: true,
      lastName: true,
      sex: true,
      dateOfBirth: true,
      status: true,
      studentId: true,
    },
  })
}

/** Rattachement d'une pièce jointe (T2a) : l'objet existe-t-il dans l'école ? Non caché : sert à écrire. */
export async function findApplicantForDocument(id: string, schoolId: string) {
  return prisma.applicant.findFirst({
    where: { id, schoolId },
    select: { id: true },
  })
}
