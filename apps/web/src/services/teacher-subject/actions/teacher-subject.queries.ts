'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getTeacherSubjects } from '../database'
import { teacherSubjectsFilterSchema } from '../validation'

export async function getTeacherSubjectsAction(teacherId?: string) {
  const auth = await authAccess({ permission: { resource: 'TEACHER', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const filter = v.safeParse(teacherSubjectsFilterSchema, teacherId)
  if (!filter.success) return { error: filter.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await getTeacherSubjects(auth.data.schoolId, filter.output) }
  } catch (error) {
    return buildError(error)
  }
}
