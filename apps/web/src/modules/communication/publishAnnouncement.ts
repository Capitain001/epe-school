import 'server-only'
import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { createAnnouncementDeliveriesInTx } from '@/services/announcement-delivery/server'
import { findAnnouncementForPublish, markAnnouncementPublishedInTx } from '@/services/announcement/server'
import { getGuardianUserIdsForSchool } from '@/services/guardian-student/server'
import { getActiveStaffUserIds } from '@/services/user-school/server'
import type { PublishAnnouncementOutput } from '@/services/announcement/validation'

/**
 * Publie une annonce en UNE transaction :
 * résout la liste figée des destinataires selon `audience`, crée les lignes
 * `AnnouncementDelivery` (destinataire × canal) et pose `publishedAt`.
 */
export async function publishAnnouncement(schoolId: string, input: PublishAnnouncementOutput) {
  const announcement = await findAnnouncementForPublish(prisma, input.announcementId, schoolId)
  if (!announcement) {
    throw new AppError({ message: 'Annonce introuvable dans cette école', code: ERROR_CODES.NOT_FOUND })
  }
  if (announcement.publishedAt) {
    throw new AppError({ message: 'Cette annonce a déjà été publiée', code: ERROR_CODES.CONFLICT })
  }

  let recipientIds: string[] = []
  if (announcement.audience === 'ALL_STAFF') {
    recipientIds = await getActiveStaffUserIds(schoolId)
  } else if (announcement.audience === 'ALL_GUARDIANS') {
    recipientIds = await getGuardianUserIdsForSchool(schoolId)
  } else if (announcement.audience === 'CLASSROOM') {
    recipientIds = await getGuardianUserIdsForSchool(schoolId, announcement.classroomId ?? undefined)
  } else {
    recipientIds = [...new Set(input.recipientIds ?? [])]
    if (recipientIds.length === 0) {
      throw new AppError({
        message: 'Au moins un destinataire est requis pour une annonce individuelle',
        code: ERROR_CODES.BAD_REQUEST,
      })
    }
  }

  const deliveriesInput = recipientIds.flatMap((recipientId) =>
    input.channels.map((channel) => ({
      schoolId,
      announcementId: announcement.id,
      recipientId,
      channel,
    })),
  )

  const result = await prisma.$transaction(async (tx) => {
    const published = await markAnnouncementPublishedInTx(tx, announcement.id, schoolId)
    const deliveriesCount = await createAnnouncementDeliveriesInTx(tx, deliveriesInput)
    return { ...published, recipientsCount: recipientIds.length, deliveriesCount }
  })

  await invalidateEvent('ANNOUNCEMENT_PUBLISHED', schoolId, announcement.id)
  return result
}
