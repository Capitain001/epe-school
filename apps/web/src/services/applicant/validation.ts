import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import type { AdmitApplicantData, CreateApplicantData, UpdateApplicantStatusData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))
const personName = v.pipe(v.string(), v.trim(), v.minLength(1, 'Requis'), v.maxLength(100))
const optionalText = v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(255))))
const optionalDate = v.optional(
  v.nullable(
    v.union([
      v.date(),
      v.pipe(v.string(), v.isoDate('Date invalide (AAAA-MM-JJ)'), v.transform((s) => new Date(`${s}T00:00:00.000Z`))),
    ]),
  ),
)

export const createApplicantSchema = v.object({
  academicYearId: id,
  gradeLevelId: id,
  firstName: personName,
  lastName: personName,
  sex: v.optional(v.nullable(v.picklist(['MALE', 'FEMALE'] as const, 'Sexe invalide'))),
  dateOfBirth: optionalDate,
  guardianName: optionalText,
  guardianPhone: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(40)))),
} satisfies Record<keyof CreateApplicantData, unknown>)

export type CreateApplicantInput = v.InferInput<typeof createApplicantSchema>
export type CreateApplicantOutput = v.InferOutput<typeof createApplicantSchema>

export const updateApplicantDataSchema = v.partial(v.omit(createApplicantSchema, ['academicYearId']))

export type UpdateApplicantDataInput = v.InferInput<typeof updateApplicantDataSchema>
export type UpdateApplicantDataOutput = v.InferOutput<typeof updateApplicantDataSchema>

export const updateApplicantSchema = validateWithId('applicantId', updateApplicantDataSchema)

export type UpdateApplicantInput = v.InferInput<typeof updateApplicantSchema>
export type UpdateApplicantOutput = v.InferOutput<typeof updateApplicantSchema>

export const updateApplicantStatusDataSchema = v.object({
  status: v.picklist(['WAITLISTED', 'REJECTED', 'WITHDRAWN'] as const, 'Statut invalide'),
  decisionNote: optionalText,
} satisfies Record<keyof UpdateApplicantStatusData, unknown>)

export type UpdateApplicantStatusDataInput = v.InferInput<typeof updateApplicantStatusDataSchema>
export type UpdateApplicantStatusDataOutput = v.InferOutput<typeof updateApplicantStatusDataSchema>

export const updateApplicantStatusSchema = validateWithId('applicantId', updateApplicantStatusDataSchema)

export type UpdateApplicantStatusInput = v.InferInput<typeof updateApplicantStatusSchema>
export type UpdateApplicantStatusOutput = v.InferOutput<typeof updateApplicantStatusSchema>

export const admitApplicantSchema = v.object({
  applicantId: id,
  classroomId: id,
  isRepeater: v.optional(v.boolean()),
  decisionNote: optionalText,
} satisfies Record<keyof AdmitApplicantData, unknown>)

export type AdmitApplicantInput = v.InferInput<typeof admitApplicantSchema>
export type AdmitApplicantOutput = v.InferOutput<typeof admitApplicantSchema>

export const applicantFilterSchema = v.optional(id)
export const applicantIdSchema = id
