'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getAnnouncementDeliveries } from '../database'
import { announcementDeliveriesFilterSchema } from '../validation'

export async function getAnnouncementDeliveriesAction(announcementId: string) {
  const auth = await authAccess({ permission: { resource: 'ANNOUNCEMENT', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(announcementDeliveriesFilterSchema, announcementId)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    return { data: await getAnnouncementDeliveries(auth.data.schoolId, parsed.output) }
  } catch (error) {
    return buildError(error)
  }
}
