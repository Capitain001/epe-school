'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError, validationError } from '@/utils/server/error'
import { editStudent, registerStudent } from '@/modules/student/manageStudent'
import { removeStudent } from '../database'
import {
  createStudentSchema,
  removeStudentSchema,
  updateStudentSchema,
  type CreateStudentInput,
  type RemoveStudentInput,
  type UpdateStudentInput,
} from '../validation'

export async function createStudentAction(input: CreateStudentInput) {
  const auth = await authAccess({ permission: { resource: 'STUDENT', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createStudentSchema, input)
  if (!parsed.success) return validationError(parsed.issues[0]?.message, 'Données invalides')

  try {
    return { data: await registerStudent(auth.data.schoolId, parsed.output) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateStudentAction(input: UpdateStudentInput) {
  const auth = await authAccess({ permission: { resource: 'STUDENT', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateStudentSchema, input)
  if (!parsed.success) return validationError(parsed.issues[0]?.message, 'Données invalides')

  try {
    return { data: await editStudent(parsed.output.studentId, auth.data.schoolId, parsed.output.data) }
  } catch (error) {
    return buildError(error)
  }
}

export async function removeStudentAction(input: RemoveStudentInput) {
  const auth = await authAccess({ permission: { resource: 'STUDENT', action: 'DELETE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(removeStudentSchema, input)
  if (!parsed.success) return validationError(parsed.issues[0]?.message, 'Données invalides')

  try {
    const data = await removeStudent(parsed.output.studentId, auth.data.schoolId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'DELETE',
      resource: 'STUDENT', // AuditLog.resource est une String libre
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
