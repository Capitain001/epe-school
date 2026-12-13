import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const roomSelect = {
  id: true,
  name: true,
  capacity: true,
} as const

export async function getRooms(schoolId: string) {
  'use cache'
  cacheTag(CACHE.ROOM(schoolId))
  cacheLife(CACHE.ROOM.life)

  return prisma.room.findMany({
    where: { schoolId },
    select: roomSelect,
    orderBy: { name: 'asc' },
  })
}

export async function getRoom(roomId: string, schoolId: string) {
  'use cache'
  cacheTag(CACHE.ROOM(schoolId, roomId))
  cacheLife(CACHE.ROOM.life)

  return prisma.room.findFirst({
    where: { id: roomId, schoolId },
    select: roomSelect,
  })
}
