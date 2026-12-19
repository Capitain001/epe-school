'use server'

import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getTimePeriods } from '../database'

export async function getTimePeriodsAction() {
  const auth = await authAccess({ permission: { resource: 'TIMETABLE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  try {
    return { data: await getTimePeriods(auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}
