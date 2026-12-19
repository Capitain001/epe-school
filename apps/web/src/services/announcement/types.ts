export * from './generated.types'

import type { AnnouncementAudience, DeliveryChannel } from '@/generated/prisma/client'

export type CreateAnnouncementData = {
  title: string
  body: string
  audience: AnnouncementAudience
  classroomId?: string | null
}

export type PublishAnnouncementData = {
  announcementId: string
  channels: DeliveryChannel[]
  recipientIds?: string[]
}
