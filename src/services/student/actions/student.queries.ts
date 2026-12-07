'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getStudent, getStudents } from '../database'

export async function getStudentsAction() {
  const auth = await authAccess({ permission: { resource: 'STUDENT', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  try {
    return { data: await getStudents(auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}

export async function getStudentAction(studentId: string) {
  const auth = await authAccess({ permission: { resource: 'STUDENT', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(v.pipe(v.string(), v.uuid('Identifiant invalide')), studentId)
  if (!parsed.success) return { error: 'Identifiant invalide' }

  try {
    const student = await getStudent(parsed.output, auth.data.schoolId)
    return student ? { data: student } : { error: 'Élève introuvable.' }
  } catch (error) {
    return buildError(error)
  }
}
