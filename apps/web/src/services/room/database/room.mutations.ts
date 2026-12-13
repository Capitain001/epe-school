import { prisma } from '@/lib/prisma'
import { invalidateEvent } from '@/cache/server/graph'
import { tryConstraint } from '@/utils/server/prisma'
import type { CreateRoomOutput, UpdateRoomOutput } from '../validation'

const roomSelect = {
  id: true,
  name: true,
  capacity: true,
} as const

export async function createRoom(data: CreateRoomOutput & { schoolId: string }) {
  const room = await tryConstraint(
    prisma.room.create({ data, select: roomSelect }),
  )

  await invalidateEvent('ROOM_CREATED', data.schoolId)
  return room
}

export async function updateRoom(roomId: string, schoolId: string, data: UpdateRoomOutput['data']) {
  const room = await tryConstraint(
    prisma.room.update({
      where: { id: roomId, schoolId },
      data,
      select: roomSelect,
    }),
  )

  await invalidateEvent('ROOM_UPDATED', schoolId, roomId)
  return room
}

export async function deleteRoom(roomId: string, schoolId: string) {
  await tryConstraint(
    prisma.room.delete({ where: { id: roomId, schoolId }, select: { id: true } }),
  )

  await invalidateEvent('ROOM_DELETED', schoolId, roomId)
  return { id: roomId }
}
