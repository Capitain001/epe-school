'use server'

import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getTeachers } from '../database'

export async function getTeachersAction() {
  const auth = await authAccess({ permission: { resource: 'TEACHER', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  try {
    return { data: await getTeachers(auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}
