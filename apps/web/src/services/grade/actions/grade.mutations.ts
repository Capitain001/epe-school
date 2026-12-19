'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { saveGrade } from '../database'
import { saveGradeSchema, type SaveGradeInput } from '../validation'

export async function saveGradeAction(input: SaveGradeInput) {
  const auth = await authAccess({ permission: { resource: 'GRADE', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(saveGradeSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await saveGrade({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}
