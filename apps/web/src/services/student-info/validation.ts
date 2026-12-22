import * as v from 'valibot'
import { BLOOD_GROUPS } from './policy'

const uuid = v.pipe(v.string(), v.uuid('Identifiant invalide'))
const optText = (max: number) =>
  v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(max, `Maximum ${max} caractères`))))

export const medicalInfoSchema = v.object({
  bloodGroup: v.optional(v.nullable(v.picklist(BLOOD_GROUPS, 'Groupe sanguin invalide'))),
  allergies: optText(300),
  chronicConditions: optText(500),
  emergencyNote: optText(500),
})

export const documentChecklistSchema = v.object({
  birthCertificate: v.optional(v.boolean(), false),
  exitCertificate: v.optional(v.boolean(), false),
  vaccination: v.optional(v.boolean(), false),
  insurance: v.optional(v.boolean(), false),
  photo: v.optional(v.boolean(), false),
})

export const upsertStudentProfileDetailsSchema = v.object({
  studentId: uuid,
  nationalId: optText(60),
  previousSchoolName: optText(160),
  previousLevel: optText(80),
  previousAverage: v.optional(
    v.nullable(v.pipe(v.number(), v.minValue(0, 'Moyenne négative'), v.maxValue(100, 'Moyenne invalide'))),
  ),
  documentChecklist: v.optional(documentChecklistSchema),
  medicalInfo: v.optional(v.nullable(medicalInfoSchema)),
  confidentialNotes: optText(2000),
})

export type UpsertStudentProfileDetailsInput = v.InferInput<typeof upsertStudentProfileDetailsSchema>
export type UpsertStudentProfileDetailsOutput = v.InferOutput<typeof upsertStudentProfileDetailsSchema>
