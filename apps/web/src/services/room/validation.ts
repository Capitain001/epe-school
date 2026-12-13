import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import type { CreateRoomData } from './types'

export const createRoomSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.minLength(1, 'Requis'), v.maxLength(100)),
  capacity: v.optional(v.nullable(v.pipe(v.number(), v.integer(), v.minValue(1, 'Capacité invalide')))),
} satisfies Record<keyof CreateRoomData, unknown>)

export type CreateRoomInput = v.InferInput<typeof createRoomSchema>
export type CreateRoomOutput = v.InferOutput<typeof createRoomSchema>

export const updateRoomDataSchema = v.partial(createRoomSchema)
export const updateRoomSchema = validateWithId('roomId', updateRoomDataSchema)

export type UpdateRoomInput = v.InferInput<typeof updateRoomSchema>
export type UpdateRoomOutput = v.InferOutput<typeof updateRoomSchema>

export const removeRoomSchema = v.object({
  roomId: v.pipe(v.string(), v.uuid('Identifiant invalide')),
})

export type RemoveRoomInput = v.InferInput<typeof removeRoomSchema>
