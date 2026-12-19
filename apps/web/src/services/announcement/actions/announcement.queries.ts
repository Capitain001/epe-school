'use server'

import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getAnnouncements } from '../database'

export async function getAnnouncementsAction() {
  const auth = await authAccess({ permission: { resource: 'ANNOUNCEMENT', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  try {
    return { data: await getAnnouncements(auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}
