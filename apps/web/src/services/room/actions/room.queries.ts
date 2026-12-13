'use server'

import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getRooms } from '../database'

export async function getRoomsAction() {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  try {
    return { data: await getRooms(auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}
