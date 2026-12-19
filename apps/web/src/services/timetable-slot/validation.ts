import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import type { CreateTimetableSlotData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))

export const createTimetableSlotSchema = v.object({
  classroomId: id,
  subjectId: id,
  teacherId: id,
  roomId: v.optional(v.nullable(id)),
  dayOfWeek: v.pipe(v.number(), v.integer(), v.minValue(1, 'Jour invalide'), v.maxValue(7, 'Jour invalide')),
  periodId: id,
} satisfies Record<keyof CreateTimetableSlotData, unknown>)

export type CreateTimetableSlotInput = v.InferInput<typeof createTimetableSlotSchema>
export type CreateTimetableSlotOutput = v.InferOutput<typeof createTimetableSlotSchema>

export const updateTimetableSlotDataSchema = v.partial(createTimetableSlotSchema)
export const updateTimetableSlotSchema = validateWithId('slotId', updateTimetableSlotDataSchema)

export type UpdateTimetableSlotInput = v.InferInput<typeof updateTimetableSlotSchema>
export type UpdateTimetableSlotOutput = v.InferOutput<typeof updateTimetableSlotSchema>

export const removeTimetableSlotSchema = v.object({ slotId: id })
export type RemoveTimetableSlotInput = v.InferInput<typeof removeTimetableSlotSchema>

export const timetableSlotsFilterSchema = v.optional(id)
