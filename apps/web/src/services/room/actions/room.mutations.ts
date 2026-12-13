'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { createRoom, deleteRoom, updateRoom } from '../database'
import {
  createRoomSchema,
  removeRoomSchema,
  updateRoomSchema,
  type CreateRoomInput,
  type RemoveRoomInput,
  type UpdateRoomInput,
} from '../validation'

export async function createRoomAction(input: CreateRoomInput) {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createRoomSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await createRoom({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateRoomAction(input: UpdateRoomInput) {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateRoomSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await updateRoom(parsed.output.roomId, auth.data.schoolId, parsed.output.data) }
  } catch (error) {
    return buildError(error)
  }
}

export async function deleteRoomAction(input: RemoveRoomInput) {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'DELETE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(removeRoomSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await deleteRoom(parsed.output.roomId, auth.data.schoolId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'DELETE',
      resource: 'ROOM', // AuditLog.resource est une String libre
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
