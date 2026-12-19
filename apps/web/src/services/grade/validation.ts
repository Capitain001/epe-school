import * as v from 'valibot'
import { GRADE_STATUSES } from './constants'
import type { SaveGradeData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))

export const saveGradeSchema = v.object({
  evaluationId: id,
  enrollmentId: id,
  status: v.picklist(GRADE_STATUSES, 'Statut de note invalide'),
  score: v.optional(v.nullable(v.number('Note invalide'))),
  remark: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(300)))),
} satisfies Record<keyof SaveGradeData, unknown>)

export type SaveGradeInput = v.InferInput<typeof saveGradeSchema>
export type SaveGradeOutput = v.InferOutput<typeof saveGradeSchema>

export const gradesByEvaluationFilterSchema = id
