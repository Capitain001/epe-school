import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const incidentSelect = {
  id: true,
  enrollmentId: true,
  occurredAt: true,
  category: true,
  severity: true,
  description: true,
  createdAt: true,
  reportedBy: { select: { id: true, firstName: true, lastName: true } },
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
  sanctions: {
    select: { id: true, type: true, startDate: true, endDate: true, note: true, notifiedGuardianAt: true },
    orderBy: { createdAt: 'desc' as const },
  },
} as const

export async function getDisciplineIncidents(schoolId: string, enrollmentId?: string) {
  'use cache'
  cacheTag(CACHE.DISCIPLINE_INCIDENT(schoolId))
  cacheLife(CACHE.DISCIPLINE_INCIDENT.life)

  return prisma.disciplineIncident.findMany({
    where: { schoolId, deletedAt: null, ...(enrollmentId ? { enrollmentId } : {}) },
    select: incidentSelect,
    orderBy: [{ occurredAt: 'desc' }],
  })
}

export async function isDisciplineIncidentActive(incidentId: string, schoolId: string) {
  const row = await prisma.disciplineIncident.findFirst({
    where: { id: incidentId, schoolId, deletedAt: null },
    select: { id: true },
  })
  return row !== null
}

/** Rattachement d'une pièce jointe (T2a) : l'objet existe-t-il dans l'école ? Non caché : sert à écrire. */
export async function findDisciplineIncidentForDocument(id: string, schoolId: string) {
  return prisma.disciplineIncident.findFirst({
    where: { id, schoolId, deletedAt: null },
    select: { id: true },
  })
}
