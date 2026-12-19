'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getEvaluations } from '../database'
import { evaluationsFilterSchema, type EvaluationsFilterInput } from '../validation'

export async function getEvaluationsAction(filter?: EvaluationsFilterInput) {
  const auth = await authAccess({ permission: { resource: 'GRADE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(evaluationsFilterSchema, filter)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Filtre invalide' }

  try {
    return { data: await getEvaluations(auth.data.schoolId, parsed.output) }
  } catch (error) {
    return buildError(error)
  }
}
