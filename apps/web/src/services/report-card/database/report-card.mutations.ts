import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import { canRevokeReportCard } from '../policy'

const reportCardMutationSelect = {
  id: true,
  enrollmentId: true,
  termId: true,
  version: true,
  status: true,
  publishedAt: true,
  revokedAt: true,
  revokeReason: true,
} as const

/** Création transactionnelle d'un bulletin publié (orchestrée par `modules/evaluation/publishReportCard`). */
export async function createPublishedReportCardInTx(
  tx: Prisma.TransactionClient,
  data: {
    schoolId: string
    enrollmentId: string
    termId: string | null
    version: number
    data: Prisma.InputJsonValue
  },
) {
  return tryConstraint(
    tx.reportCard.create({
      data: {
        ...data,
        status: 'PUBLISHED',
        publishedAt: new Date(),
      },
      select: reportCardMutationSelect,
    }),
  )
}

export async function revokeReportCard(reportCardId: string, schoolId: string, revokeReason: string) {
  const existing = await prisma.reportCard.findFirst({
    where: { id: reportCardId, schoolId },
    select: { id: true, status: true },
  })
  if (!existing) throw new AppError({ message: 'Bulletin introuvable dans cette école', code: ERROR_CODES.NOT_FOUND })

  const verdict = canRevokeReportCard(existing.status)
  if (!verdict.ok) throw new AppError({ message: verdict.reason, code: ERROR_CODES.CONFLICT })

  // Ne modifie jamais `data` (immuable hors DRAFT par trigger 50_evaluation.sql).
  const record = await tryConstraint(
    prisma.reportCard.update({
      where: { id: reportCardId, schoolId },
      data: { status: 'REVOKED', revokedAt: new Date(), revokeReason },
      select: reportCardMutationSelect,
    }),
  )

  await invalidateEvent('REPORT_CARD_REVOKED', schoolId, reportCardId)
  return record
}

/** Met à jour uniquement `pdfPath` après écriture disque atomique (autorisé par `50_evaluation.sql`). */
export async function setReportCardPdfPath(reportCardId: string, schoolId: string, pdfPath: string) {
  return prisma.reportCard.updateMany({
    where: { id: reportCardId, schoolId },
    data: { pdfPath },
  })
}
