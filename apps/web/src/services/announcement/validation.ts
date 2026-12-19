import * as v from 'valibot'
import { DELIVERY_CHANNELS } from '@/services/announcement-delivery/constants'
import { ANNOUNCEMENT_AUDIENCES } from './constants'
import type { CreateAnnouncementData, PublishAnnouncementData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))

export const createAnnouncementSchema = v.object({
  title: v.pipe(v.string(), v.trim(), v.minLength(2, 'Titre requis'), v.maxLength(200)),
  body: v.pipe(v.string(), v.trim(), v.minLength(2, 'Contenu requis'), v.maxLength(5000)),
  audience: v.picklist(ANNOUNCEMENT_AUDIENCES, 'Audience invalide'),
  classroomId: v.optional(v.nullable(id)),
} satisfies Record<keyof CreateAnnouncementData, unknown>)

export type CreateAnnouncementInput = v.InferInput<typeof createAnnouncementSchema>
export type CreateAnnouncementOutput = v.InferOutput<typeof createAnnouncementSchema>

export const publishAnnouncementSchema = v.object({
  announcementId: id,
  channels: v.pipe(
    v.array(v.picklist(DELIVERY_CHANNELS, 'Canal invalide')),
    v.minLength(1, 'Au moins un canal de diffusion est requis'),
  ),
  recipientIds: v.optional(v.array(id)),
} satisfies Record<keyof PublishAnnouncementData, unknown>)

export type PublishAnnouncementInput = v.InferInput<typeof publishAnnouncementSchema>
export type PublishAnnouncementOutput = v.InferOutput<typeof publishAnnouncementSchema>
