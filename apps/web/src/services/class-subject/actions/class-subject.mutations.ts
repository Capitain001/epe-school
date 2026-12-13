'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { createClassSubject, deleteClassSubject, updateClassSubject } from '../database'
import {
  createClassSubjectSchema,
  removeClassSubjectSchema,
  updateClassSubjectSchema,
  type CreateClassSubjectInput,
  type RemoveClassSubjectInput,
  type UpdateClassSubjectInput,
} from '../validation'

export async function createClassSubjectAction(input: CreateClassSubjectInput) {
  const auth = await authAccess({ permission: { resource: 'CLASSROOM', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createClassSubjectSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await createClassSubject({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateClassSubjectAction(input: UpdateClassSubjectInput) {
  const auth = await authAccess({ permission: { resource: 'CLASSROOM', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateClassSubjectSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await updateClassSubject(parsed.output.classSubjectId, auth.data.schoolId, parsed.output.data) }
  } catch (error) {
    return buildError(error)
  }
}

export async function deleteClassSubjectAction(input: RemoveClassSubjectInput) {
  const auth = await authAccess({ permission: { resource: 'CLASSROOM', action: 'DELETE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(removeClassSubjectSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await deleteClassSubject(parsed.output.classSubjectId, auth.data.schoolId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'DELETE',
      resource: 'CLASS_SUBJECT', // AuditLog.resource est une String libre
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
