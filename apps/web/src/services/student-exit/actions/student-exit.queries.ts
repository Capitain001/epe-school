'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getStudentExits } from '../database'
import { studentExitsFilterSchema } from '../validation'

export async function getStudentExitsAction(studentId?: string) {
  const auth = await authAccess({ permission: { resource: 'STUDENT', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const filter = v.safeParse(studentExitsFilterSchema, studentId)
  if (!filter.success) return { error: filter.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await getStudentExits(auth.data.schoolId, filter.output) }
  } catch (error) {
    return buildError(error)
  }
}
