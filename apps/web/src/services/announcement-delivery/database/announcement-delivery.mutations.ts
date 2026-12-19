import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import type { DeliveryChannel, Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'

export async function createAnnouncementDeliveriesInTx(
  tx: Prisma.TransactionClient,
  items: { schoolId: string; announcementId: string; recipientId: string; channel: DeliveryChannel }[],
) {
  if (items.length === 0) return 0
  const result = await tryConstraint(
    tx.announcementDelivery.createMany({
      data: items.map((item) => ({
        ...item,
        status: item.channel === 'IN_APP' ? 'SENT' : 'PENDING',
        sentAt: item.channel === 'IN_APP' ? new Date() : null,
      })),
      skipDuplicates: true,
    }),
  )
  return result.count
}

/** Accusé de lecture : seul le destinataire (`recipientId`) peut marquer sa propre livraison lue. */
export async function markAnnouncementDeliveryRead(deliveryId: string, schoolId: string, recipientId: string) {
  const existing = await prisma.announcementDelivery.findFirst({
    where: { id: deliveryId, schoolId, recipientId },
    select: { id: true, readAt: true },
  })
  if (!existing) throw new AppError({ message: 'Livraison introuvable', code: ERROR_CODES.NOT_FOUND })

  const now = existing.readAt ?? new Date()
  const updated = await tryConstraint(
    prisma.announcementDelivery.update({
      where: { id: deliveryId },
      data: { status: 'READ', readAt: now },
      select: { id: true, status: true, readAt: true },
    }),
  )

  await invalidateEvent('ANNOUNCEMENT_DELIVERY_READ', schoolId)
  return updated
}
