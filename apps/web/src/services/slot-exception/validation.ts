import * as v from 'valibot'
import { SLOT_EXCEPTION_KINDS } from './constants'
import type { CreateSlotExceptionData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))
const dateField = v.union([
  v.date(),
  v.pipe(v.string(), v.isoDate('Date invalide (AAAA-MM-JJ)'), v.transform((s) => new Date(`${s}T00:00:00.000Z`))),
])

export const createSlotExceptionSchema = v.object({
  slotId: id,
  date: dateField,
  kind: v.picklist(SLOT_EXCEPTION_KINDS, 'Type d’exception invalide'),
  substituteTeacherId: v.optional(v.nullable(id)),
  roomId: v.optional(v.nullable(id)),
  periodId: v.optional(v.nullable(id)),
  reason: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(300)))),
} satisfies Record<keyof CreateSlotExceptionData, unknown>)

export type CreateSlotExceptionInput = v.InferInput<typeof createSlotExceptionSchema>
export type CreateSlotExceptionOutput = v.InferOutput<typeof createSlotExceptionSchema>

export const deleteSlotExceptionSchema = v.object({ slotExceptionId: id })
export type DeleteSlotExceptionInput = v.InferInput<typeof deleteSlotExceptionSchema>

export const slotExceptionsFilterSchema = v.optional(id)
