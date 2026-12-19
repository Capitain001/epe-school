'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getDisciplineIncidents } from '../database'
import { disciplineIncidentsFilterSchema } from '../validation'

// Règle R3 : jamais de socle de propriété, uniquement permission DISCIPLINE explicite.
export async function getDisciplineIncidentsAction(enrollmentId?: string) {
  const auth = await authAccess({ permission: { resource: 'DISCIPLINE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const filter = v.safeParse(disciplineIncidentsFilterSchema, enrollmentId)
  if (!filter.success) return { error: filter.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    return { data: await getDisciplineIncidents(auth.data.schoolId, filter.output) }
  } catch (error) {
    return buildError(error)
  }
}
