import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import type { JustificationStatus, Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'

const justificationSelect = {
  id: true,
  enrollmentId: true,
  fromDate: true,
  toDate: true,
  reason: true,
  status: true,
  reviewedAt: true,
  reviewNote: true,
  createdAt: true,
  enrollment: {
    select: {
      id: true,
      classroom: { select: { id: true, name: true } },
      student: {
        select: {
          id: true,
          matricule: true,
          user: { select: { firstName: true, lastName: true } },
        },
      },
    },
  },
  submittedBy: { select: { id: true, firstName: true, lastName: true } },
  reviewedBy: { select: { id: true, firstName: true, lastName: true } },
} as const

export async function getAbsenceJustifications(schoolId: string, status?: JustificationStatus) {
  'use cache'
  cacheTag(CACHE.ABSENCE_JUSTIFICATION(schoolId))
  cacheLife(CACHE.ABSENCE_JUSTIFICATION.life)

  return prisma.absenceJustification.findMany({
    where: { schoolId, ...(status ? { status } : {}) },
    select: justificationSelect,
    orderBy: [{ createdAt: 'desc' }],
  })
}

export async function findJustificationForReview(
  client: Prisma.TransactionClient | typeof prisma,
  justificationId: string,
  schoolId: string,
) {
  return client.absenceJustification.findFirst({
    where: { id: justificationId, schoolId },
    select: { id: true, enrollmentId: true, fromDate: true, toDate: true, status: true },
  })
}

/** Rattachement d'une pièce jointe (T2a) : l'objet existe-t-il dans l'école ? Non caché : sert à écrire. */
export async function findAbsenceJustificationForDocument(id: string, schoolId: string) {
  return prisma.absenceJustification.findFirst({
    where: { id, schoolId },
    select: { id: true },
  })
}
