'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { saveSubjectAppreciation } from '../database'
import { saveSubjectAppreciationSchema, type SaveSubjectAppreciationInput } from '../validation'

export async function saveSubjectAppreciationAction(input: SaveSubjectAppreciationInput) {
  const auth = await authAccess({ permission: { resource: 'GRADE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(saveSubjectAppreciationSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await saveSubjectAppreciation({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}
