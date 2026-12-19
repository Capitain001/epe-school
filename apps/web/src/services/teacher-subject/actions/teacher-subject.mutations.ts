'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { createTeacherSubject, deleteTeacherSubject } from '../database'
import {
  createTeacherSubjectSchema,
  deleteTeacherSubjectSchema,
  type CreateTeacherSubjectInput,
  type DeleteTeacherSubjectInput,
} from '../validation'

export async function createTeacherSubjectAction(input: CreateTeacherSubjectInput) {
  const auth = await authAccess({ permission: { resource: 'TEACHER', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createTeacherSubjectSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await createTeacherSubject({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function deleteTeacherSubjectAction(input: DeleteTeacherSubjectInput) {
  const auth = await authAccess({ permission: { resource: 'TEACHER', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(deleteTeacherSubjectSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await deleteTeacherSubject(parsed.output.teacherSubjectId, auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}
