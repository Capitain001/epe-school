import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import type { PublishReportCardData, RevokeReportCardData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))

export const publishReportCardSchema = v.object({
  enrollmentId: id,
  termId: v.optional(v.nullable(id)),
  absentAsZero: v.optional(v.boolean()),
} satisfies Record<keyof PublishReportCardData, unknown>)

export type PublishReportCardInput = v.InferInput<typeof publishReportCardSchema>
export type PublishReportCardOutput = v.InferOutput<typeof publishReportCardSchema>

export const revokeReportCardDataSchema = v.object({
  revokeReason: v.pipe(v.string(), v.trim(), v.minLength(3, 'Motif de révocation requis'), v.maxLength(500)),
} satisfies Record<keyof RevokeReportCardData, unknown>)

export type RevokeReportCardDataInput = v.InferInput<typeof revokeReportCardDataSchema>
export type RevokeReportCardDataOutput = v.InferOutput<typeof revokeReportCardDataSchema>

export const revokeReportCardSchema = validateWithId('reportCardId', revokeReportCardDataSchema)

export type RevokeReportCardInput = v.InferInput<typeof revokeReportCardSchema>
export type RevokeReportCardOutput = v.InferOutput<typeof revokeReportCardSchema>

export const reportCardsFilterSchema = v.optional(
  v.object({
    classroomId: v.optional(id),
    termId: v.optional(v.nullable(id)),
    enrollmentId: v.optional(id),
  }),
)
export type ReportCardsFilterInput = v.InferInput<typeof reportCardsFilterSchema>
