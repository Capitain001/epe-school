import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import type { CreateClassCouncilData, UpdateClassCouncilData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))
const optionalDate = v.optional(
  v.nullable(
    v.union([
      v.date(),
      v.pipe(v.string(), v.isoDate('Date invalide (AAAA-MM-JJ)'), v.transform((s) => new Date(`${s}T00:00:00.000Z`))),
    ]),
  ),
)

export const createClassCouncilSchema = v.object({
  classroomId: id,
  termId: id,
  heldAt: optionalDate,
  minutes: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(5000)))),
} satisfies Record<keyof CreateClassCouncilData, unknown>)

export type CreateClassCouncilInput = v.InferInput<typeof createClassCouncilSchema>
export type CreateClassCouncilOutput = v.InferOutput<typeof createClassCouncilSchema>

export const updateClassCouncilDataSchema = v.object({
  heldAt: optionalDate,
  minutes: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(5000)))),
} satisfies Record<keyof UpdateClassCouncilData, unknown>)

export type UpdateClassCouncilDataInput = v.InferInput<typeof updateClassCouncilDataSchema>
export type UpdateClassCouncilDataOutput = v.InferOutput<typeof updateClassCouncilDataSchema>

export const updateClassCouncilSchema = validateWithId('councilId', updateClassCouncilDataSchema)

export type UpdateClassCouncilInput = v.InferInput<typeof updateClassCouncilSchema>
export type UpdateClassCouncilOutput = v.InferOutput<typeof updateClassCouncilSchema>

export const classCouncilIdSchema = v.object({ councilId: id })
export type ClassCouncilIdInput = v.InferInput<typeof classCouncilIdSchema>

export const classCouncilsFilterSchema = v.optional(id)
