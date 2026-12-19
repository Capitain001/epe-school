import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'

const announcementSelect = {
  id: true,
  title: true,
  body: true,
  audience: true,
  classroomId: true,
  publishedAt: true,
  createdAt: true,
  classroom: { select: { id: true, name: true } },
  author: { select: { id: true, firstName: true, lastName: true } },
  _count: { select: { deliveries: true } },
} as const

export async function getAnnouncements(schoolId: string) {
  'use cache'
  cacheTag(CACHE.ANNOUNCEMENT(schoolId))
  cacheLife(CACHE.ANNOUNCEMENT.life)

  return prisma.announcement.findMany({
    where: { schoolId },
    select: announcementSelect,
    orderBy: [{ createdAt: 'desc' }],
  })
}

export async function findAnnouncementForPublish(
  client: Prisma.TransactionClient | typeof prisma,
  announcementId: string,
  schoolId: string,
) {
  return client.announcement.findFirst({
    where: { id: announcementId, schoolId },
    select: { id: true, audience: true, classroomId: true, publishedAt: true },
  })
}

/** Rattachement d'une pièce jointe (T2a) : l'objet existe-t-il dans l'école ? Non caché : sert à écrire. */
export async function findAnnouncementForDocument(id: string, schoolId: string) {
  return prisma.announcement.findFirst({
    where: { id, schoolId },
    select: { id: true },
  })
}
