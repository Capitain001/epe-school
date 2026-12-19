import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import { JUSTIFICATION_STATUSES } from './constants'
import type { CreateAbsenceJustificationData, ReviewAbsenceJustificationData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))
const dateField = v.union([
  v.date(),
  v.pipe(v.string(), v.isoDate('Date invalide (AAAA-MM-JJ)'), v.transform((s) => new Date(`${s}T00:00:00.000Z`))),
])

export const createAbsenceJustificationSchema = v.object({
  enrollmentId: id,
  fromDate: dateField,
  toDate: dateField,
  reason: v.pipe(v.string(), v.trim(), v.minLength(2, 'Motif requis'), v.maxLength(500)),
} satisfies Record<keyof CreateAbsenceJustificationData, unknown>)

export type CreateAbsenceJustificationInput = v.InferInput<typeof createAbsenceJustificationSchema>
export type CreateAbsenceJustificationOutput = v.InferOutput<typeof createAbsenceJustificationSchema>

export const reviewAbsenceJustificationDataSchema = v.object({
  decision: v.picklist(['APPROVED', 'REJECTED'] as const, 'Décision invalide'),
  reviewNote: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(500)))),
} satisfies Record<keyof ReviewAbsenceJustificationData, unknown>)

export type ReviewAbsenceJustificationDataInput = v.InferInput<typeof reviewAbsenceJustificationDataSchema>
export type ReviewAbsenceJustificationDataOutput = v.InferOutput<typeof reviewAbsenceJustificationDataSchema>

export const reviewAbsenceJustificationSchema = validateWithId(
  'justificationId',
  reviewAbsenceJustificationDataSchema,
)

export type ReviewAbsenceJustificationInput = v.InferInput<typeof reviewAbsenceJustificationSchema>
export type ReviewAbsenceJustificationOutput = v.InferOutput<typeof reviewAbsenceJustificationSchema>

export const absenceJustificationsFilterSchema = v.optional(
  v.picklist(JUSTIFICATION_STATUSES, 'Statut invalide'),
)
