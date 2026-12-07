'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getClassSubjects } from '../database'
import { classSubjectsFilterSchema } from '../validation'

/** Matières enseignées dans une classe (avec coefficient et volume horaire). */
export async function getClassSubjectsAction(classroomId: string) {
  const auth = await authAccess({ permission: { resource: 'CLASSROOM', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const filter = v.safeParse(classSubjectsFilterSchema, classroomId)
  if (!filter.success) return { error: filter.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await getClassSubjects(auth.data.schoolId, filter.output) }
  } catch (error) {
    return buildError(error)
  }
}
