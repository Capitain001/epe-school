'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { createSubject, deleteSubject, updateSubject } from '../database'
import {
  createSubjectSchema,
  removeSubjectSchema,
  updateSubjectSchema,
  type CreateSubjectInput,
  type RemoveSubjectInput,
  type UpdateSubjectInput,
} from '../validation'

export async function createSubjectAction(input: CreateSubjectInput) {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createSubjectSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await createSubject({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateSubjectAction(input: UpdateSubjectInput) {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateSubjectSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await updateSubject(parsed.output.subjectId, auth.data.schoolId, parsed.output.data) }
  } catch (error) {
    return buildError(error)
  }
}

export async function deleteSubjectAction(input: RemoveSubjectInput) {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'DELETE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(removeSubjectSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await deleteSubject(parsed.output.subjectId, auth.data.schoolId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'DELETE',
      resource: 'SUBJECT', // AuditLog.resource est une String libre
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
