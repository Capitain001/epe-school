import * as v from 'valibot'
import { STUDENT_EXIT_REASONS } from './constants'
import type { CreateStudentExitData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))
const exitDate = v.union([
  v.date(),
  v.pipe(v.string(), v.isoDate('Date invalide (AAAA-MM-JJ)'), v.transform((s) => new Date(`${s}T00:00:00.000Z`))),
])

export const createStudentExitSchema = v.object({
  studentId: id,
  reason: v.picklist(STUDENT_EXIT_REASONS, 'Motif de sortie invalide'),
  exitDate,
  destinationSchool: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(200)))),
  note: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(500)))),
} satisfies Record<keyof CreateStudentExitData, unknown>)

export type CreateStudentExitInput = v.InferInput<typeof createStudentExitSchema>
export type CreateStudentExitOutput = v.InferOutput<typeof createStudentExitSchema>

export const studentExitsFilterSchema = v.optional(id)
