'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getClassCouncils } from '../database'
import { classCouncilsFilterSchema } from '../validation'

export async function getClassCouncilsAction(termId?: string) {
  const auth = await authAccess({ permission: { resource: 'CLASS_COUNCIL', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const filter = v.safeParse(classCouncilsFilterSchema, termId)
  if (!filter.success) return { error: filter.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    return { data: await getClassCouncils(auth.data.schoolId, filter.output) }
  } catch (error) {
    return buildError(error)
  }
}
