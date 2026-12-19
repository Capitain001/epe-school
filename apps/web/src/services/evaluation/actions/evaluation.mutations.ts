'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { createEvaluation, removeEvaluation, setEvaluationLocked, updateEvaluation } from '../database'
import {
  createEvaluationSchema,
  evaluationIdSchema,
  updateEvaluationSchema,
  type CreateEvaluationInput,
  type EvaluationIdInput,
  type UpdateEvaluationInput,
} from '../validation'

export async function createEvaluationAction(input: CreateEvaluationInput) {
  const auth = await authAccess({ permission: { resource: 'GRADE', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createEvaluationSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await createEvaluation({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateEvaluationAction(input: UpdateEvaluationInput) {
  const auth = await authAccess({ permission: { resource: 'GRADE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateEvaluationSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await updateEvaluation(parsed.output.evaluationId, auth.data.schoolId, parsed.output.data) }
  } catch (error) {
    return buildError(error)
  }
}

export async function lockEvaluationAction(input: EvaluationIdInput) {
  const auth = await authAccess({ permission: { resource: 'GRADE', action: 'APPROVE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(evaluationIdSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    const data = await setEvaluationLocked(parsed.output.evaluationId, auth.data.schoolId, true)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'EVALUATION',
      resourceId: data.id,
      details: { isLocked: true },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function unlockEvaluationAction(input: EvaluationIdInput) {
  const auth = await authAccess({ permission: { resource: 'GRADE', action: 'APPROVE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(evaluationIdSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    const data = await setEvaluationLocked(parsed.output.evaluationId, auth.data.schoolId, false)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'EVALUATION',
      resourceId: data.id,
      details: { isLocked: false },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function removeEvaluationAction(input: EvaluationIdInput) {
  const auth = await authAccess({ permission: { resource: 'GRADE', action: 'DELETE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(evaluationIdSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    const data = await removeEvaluation(parsed.output.evaluationId, auth.data.schoolId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'DELETE',
      resource: 'EVALUATION',
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
