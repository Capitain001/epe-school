import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const deliverySelect = {
  id: true,
  announcementId: true,
  recipientId: true,
  channel: true,
  status: true,
  sentAt: true,
  readAt: true,
  recipient: { select: { id: true, firstName: true, lastName: true } },
} as const

export async function getAnnouncementDeliveries(schoolId: string, announcementId: string) {
  'use cache'
  cacheTag(CACHE.ANNOUNCEMENT_DELIVERY(schoolId))
  cacheLife(CACHE.ANNOUNCEMENT_DELIVERY.life)

  return prisma.announcementDelivery.findMany({
    where: { schoolId, announcementId },
    select: deliverySelect,
    orderBy: [{ status: 'asc' }],
  })
}
