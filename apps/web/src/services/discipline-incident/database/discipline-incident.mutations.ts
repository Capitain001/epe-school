import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { tryConstraint } from '@/utils/server/prisma'
import type { CreateDisciplineIncidentOutput } from '../validation'

export async function createDisciplineIncident(
  data: CreateDisciplineIncidentOutput & { schoolId: string; reportedById: string },
) {
  const record = await tryConstraint(
    prisma.disciplineIncident.create({
      data,
      select: { id: true, enrollmentId: true, severity: true, occurredAt: true },
    }),
  )

  await invalidateEvent('DISCIPLINE_INCIDENT_CREATED', data.schoolId)
  return record
}

export async function removeDisciplineIncident(incidentId: string, schoolId: string) {
  await tryConstraint(
    prisma.disciplineIncident.update({
      where: { id: incidentId, schoolId, deletedAt: null },
      data: { deletedAt: new Date() },
      select: { id: true },
    }),
  )

  await invalidateEvent('DISCIPLINE_INCIDENT_REMOVED', schoolId, incidentId)
  return { id: incidentId }
}
