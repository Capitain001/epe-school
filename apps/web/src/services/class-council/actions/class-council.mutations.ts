'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { createClassCouncil, setClassCouncilClosed, updateClassCouncil } from '../database'
import {
  classCouncilIdSchema,
  createClassCouncilSchema,
  updateClassCouncilSchema,
  type ClassCouncilIdInput,
  type CreateClassCouncilInput,
  type UpdateClassCouncilInput,
} from '../validation'

export async function createClassCouncilAction(input: CreateClassCouncilInput) {
  const auth = await authAccess({ permission: { resource: 'CLASS_COUNCIL', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createClassCouncilSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await createClassCouncil({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateClassCouncilAction(input: UpdateClassCouncilInput) {
  const auth = await authAccess({ permission: { resource: 'CLASS_COUNCIL', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateClassCouncilSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await updateClassCouncil(parsed.output.councilId, auth.data.schoolId, parsed.output.data) }
  } catch (error) {
    return buildError(error)
  }
}

export async function closeClassCouncilAction(input: ClassCouncilIdInput) {
  const auth = await authAccess({ permission: { resource: 'CLASS_COUNCIL', action: 'APPROVE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(classCouncilIdSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    const data = await setClassCouncilClosed(parsed.output.councilId, auth.data.schoolId, true)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'CLASS_COUNCIL',
      resourceId: data.id,
      details: { isClosed: true },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function reopenClassCouncilAction(input: ClassCouncilIdInput) {
  const auth = await authAccess({ permission: { resource: 'CLASS_COUNCIL', action: 'APPROVE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(classCouncilIdSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    const data = await setClassCouncilClosed(parsed.output.councilId, auth.data.schoolId, false)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'CLASS_COUNCIL',
      resourceId: data.id,
      details: { isClosed: false },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
