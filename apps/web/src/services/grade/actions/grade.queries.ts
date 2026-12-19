'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getGradesByEvaluation } from '../database'
import { gradesByEvaluationFilterSchema } from '../validation'

export async function getGradesByEvaluationAction(evaluationId: string) {
  const auth = await authAccess({ permission: { resource: 'GRADE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(gradesByEvaluationFilterSchema, evaluationId)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    return { data: await getGradesByEvaluation(auth.data.schoolId, parsed.output) }
  } catch (error) {
    return buildError(error)
  }
}
