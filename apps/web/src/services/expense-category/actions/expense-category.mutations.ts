'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { createExpenseCategory, removeExpenseCategory, updateExpenseCategory } from '../database'
import {
  createExpenseCategorySchema,
  removeExpenseCategorySchema,
  updateExpenseCategorySchema,
  type CreateExpenseCategoryInput,
  type RemoveExpenseCategoryInput,
  type UpdateExpenseCategoryInput,
} from '../validation'

export async function createExpenseCategoryAction(input: CreateExpenseCategoryInput) {
  const auth = await authAccess({ permission: { resource: 'EXPENSE', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createExpenseCategorySchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await createExpenseCategory(auth.data.schoolId, parsed.output)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'CREATE',
      resource: 'EXPENSE_CATEGORY',
      resourceId: data.id,
      details: { name: data.name },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateExpenseCategoryAction(input: UpdateExpenseCategoryInput) {
  const auth = await authAccess({ permission: { resource: 'EXPENSE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateExpenseCategorySchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await updateExpenseCategory(
      parsed.output.expenseCategoryId,
      auth.data.schoolId,
      parsed.output.data,
    )
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'EXPENSE_CATEGORY',
      resourceId: data.id,
      details: { name: data.name },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function removeExpenseCategoryAction(input: RemoveExpenseCategoryInput) {
  const auth = await authAccess({ permission: { resource: 'EXPENSE', action: 'DELETE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(removeExpenseCategorySchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    const data = await removeExpenseCategory(parsed.output.expenseCategoryId, auth.data.schoolId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'DELETE',
      resource: 'EXPENSE_CATEGORY',
      resourceId: data.id,
      details: { name: data.name },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
