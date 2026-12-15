import * as v from 'valibot'
import type { CreateTeacherData } from './types'

const personName = v.pipe(v.string(), v.trim(), v.minLength(1, 'Requis'), v.maxLength(100))

export const createTeacherSchema = v.object({
  firstName: personName,
  lastName: personName,
  email: v.pipe(v.string(), v.trim(), v.toLowerCase(), v.email('Email invalide')),
  passwordMode: v.optional(v.picklist(['GENERATED', 'FIXED'], 'Mode de mot de passe invalide'), 'GENERATED'),
  password: v.optional(v.string()),
} satisfies Record<keyof CreateTeacherData, unknown>)

export type CreateTeacherInput = v.InferInput<typeof createTeacherSchema>
export type CreateTeacherOutput = v.InferOutput<typeof createTeacherSchema>

export const removeTeacherSchema = v.object({
  teacherId: v.pipe(v.string(), v.uuid('Identifiant invalide')),
})

export type RemoveTeacherInput = v.InferInput<typeof removeTeacherSchema>
