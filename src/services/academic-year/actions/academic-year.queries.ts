'use server'

import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getAcademicYears } from '../database'

export async function getAcademicYearsAction() {
  const auth = await authAccess({ roles: ['ADMIN', 'DIRECTOR'] })
  if (!auth.data) return { error: auth.error }

  try {
    return { data: await getAcademicYears(auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}
