'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { publishAnnouncement } from '@/modules/communication/publishAnnouncement'
import { createAnnouncement } from '../database'
import {
  createAnnouncementSchema,
  publishAnnouncementSchema,
  type CreateAnnouncementInput,
  type PublishAnnouncementInput,
} from '../validation'

export async function createAnnouncementAction(input: CreateAnnouncementInput) {
  const auth = await authAccess({ permission: { resource: 'ANNOUNCEMENT', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createAnnouncementSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return {
      data: await createAnnouncement({
        ...parsed.output,
        schoolId: auth.data.schoolId,
        authorId: auth.data.user.id,
      }),
    }
  } catch (error) {
    return buildError(error)
  }
}

export async function publishAnnouncementAction(input: PublishAnnouncementInput) {
  const auth = await authAccess({ permission: { resource: 'ANNOUNCEMENT', action: 'APPROVE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(publishAnnouncementSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await publishAnnouncement(auth.data.schoolId, parsed.output)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'ANNOUNCEMENT',
      resourceId: data.id,
      details: { recipientsCount: data.recipientsCount, deliveriesCount: data.deliveriesCount },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
