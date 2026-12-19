'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getDisciplineSanctions } from '../database'
import { disciplineSanctionsFilterSchema } from '../validation'

export async function getDisciplineSanctionsAction(incidentId?: string) {
  const auth = await authAccess({ permission: { resource: 'DISCIPLINE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const filter = v.safeParse(disciplineSanctionsFilterSchema, incidentId)
  if (!filter.success) return { error: filter.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    return { data: await getDisciplineSanctions(auth.data.schoolId, filter.output) }
  } catch (error) {
    return buildError(error)
  }
}
