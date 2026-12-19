import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { isDisciplineIncidentActive } from '@/services/discipline-incident/server'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import { isValidSanctionDateRange } from '../policy'
import type { CreateDisciplineSanctionOutput } from '../validation'

export async function createDisciplineSanction(
  data: CreateDisciplineSanctionOutput & { schoolId: string },
) {
  if (!isValidSanctionDateRange(data.startDate, data.endDate)) {
    throw new AppError({
      message: 'La date de fin de sanction doit suivre ou égaler la date de début',
      code: ERROR_CODES.BAD_REQUEST,
    })
  }
  if (!(await isDisciplineIncidentActive(data.incidentId, data.schoolId))) {
    throw new AppError({ message: 'Incident disciplinaire introuvable', code: ERROR_CODES.NOT_FOUND })
  }

  const record = await tryConstraint(
    prisma.disciplineSanction.create({
      data,
      select: { id: true, incidentId: true, type: true, startDate: true, endDate: true },
    }),
  )

  await invalidateEvent('DISCIPLINE_SANCTION_CREATED', data.schoolId)
  return record
}

export async function markSanctionGuardianNotified(sanctionId: string, schoolId: string) {
  const record = await tryConstraint(
    prisma.disciplineSanction.update({
      where: { id: sanctionId, schoolId },
      data: { notifiedGuardianAt: new Date() },
      select: { id: true, notifiedGuardianAt: true },
    }),
  )

  await invalidateEvent('DISCIPLINE_SANCTION_UPDATED', schoolId, sanctionId)
  return record
}
