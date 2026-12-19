import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { findClassCouncilStatus } from '@/services/class-council/server'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import type { SaveCouncilDecisionOutput } from '../validation'

export async function saveCouncilDecision(data: SaveCouncilDecisionOutput & { schoolId: string }) {
  const council = await findClassCouncilStatus(prisma, data.schoolId, { councilId: data.councilId })
  if (!council) throw new AppError({ message: 'Conseil de classe introuvable', code: ERROR_CODES.NOT_FOUND })
  if (council.isClosed) {
    throw new AppError({ message: 'Le conseil est clôturé : rouvrez-le pour modifier une décision', code: ERROR_CODES.CONFLICT })
  }

  const record = await tryConstraint(
    prisma.councilDecision.upsert({
      where: { councilId_enrollmentId: { councilId: data.councilId, enrollmentId: data.enrollmentId } },
      create: data,
      update: {
        ...(data.distinction !== undefined ? { distinction: data.distinction } : {}),
        ...(data.appreciation !== undefined ? { appreciation: data.appreciation } : {}),
      },
      select: { id: true, councilId: true, enrollmentId: true, distinction: true, appreciation: true },
    }),
  )

  await invalidateEvent('COUNCIL_DECISION_SAVED', data.schoolId)
  return record
}
