'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getSubjectAppreciations } from '../database'
import { subjectAppreciationsFilterSchema, type SubjectAppreciationsFilterInput } from '../validation'

export async function getSubjectAppreciationsAction(filter: SubjectAppreciationsFilterInput) {
  const auth = await authAccess({ permission: { resource: 'GRADE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(subjectAppreciationsFilterSchema, filter)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Filtre invalide' }

  try {
    return { data: await getSubjectAppreciations(auth.data.schoolId, parsed.output) }
  } catch (error) {
    return buildError(error)
  }
}
