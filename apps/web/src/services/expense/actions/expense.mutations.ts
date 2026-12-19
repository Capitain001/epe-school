'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import {
  approveExpense,
  createExpense,
  markExpensePaid,
  rejectExpense,
  removeExpense,
} from '../database'
import {
  approveExpenseSchema,
  createExpenseSchema,
  markExpensePaidSchema,
  rejectExpenseSchema,
  removeExpenseSchema,
  type ApproveExpenseInput,
  type CreateExpenseInput,
  type MarkExpensePaidInput,
  type RejectExpenseInput,
  type RemoveExpenseInput,
} from '../validation'

export async function createExpenseAction(input: CreateExpenseInput) {
  const auth = await authAccess({ permission: { resource: 'EXPENSE', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createExpenseSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await createExpense(auth.data.schoolId, auth.data.user.id, parsed.output)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'CREATE',
      resource: 'EXPENSE',
      resourceId: data.id,
      details: { amount: data.amount, categoryId: data.categoryId },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function approveExpenseAction(input: ApproveExpenseInput) {
  const auth = await authAccess({ permission: { resource: 'EXPENSE', action: 'APPROVE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(approveExpenseSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    const data = await approveExpense(
      parsed.output.expenseId,
      auth.data.schoolId,
      auth.data.user.id,
    )
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'EXPENSE',
      resourceId: data.id,
      details: { transition: 'PENDING->APPROVED', amount: data.amount },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function rejectExpenseAction(input: RejectExpenseInput) {
  const auth = await authAccess({ permission: { resource: 'EXPENSE', action: 'APPROVE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(rejectExpenseSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await rejectExpense(
      parsed.output.expenseId,
      auth.data.schoolId,
      auth.data.user.id,
    )
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'EXPENSE',
      resourceId: data.id,
      details: {
        transition: 'PENDING->REJECTED',
        reason: parsed.output.data.reason,
        amount: data.amount,
      },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function markExpensePaidAction(input: MarkExpensePaidInput) {
  const auth = await authAccess({ permission: { resource: 'EXPENSE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(markExpensePaidSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await markExpensePaid(
      parsed.output.expenseId,
      auth.data.schoolId,
      parsed.output.data,
    )
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'EXPENSE',
      resourceId: data.id,
      details: {
        transition: 'APPROVED->PAID',
        paymentMethod: parsed.output.data.paymentMethod ?? null,
        paidAt: parsed.output.data.paidAt?.toISOString() ?? data.date.toISOString(),
        notes: parsed.output.data.notes ?? null,
        amount: data.amount,
      },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function removeExpenseAction(input: RemoveExpenseInput) {
  const auth = await authAccess({ permission: { resource: 'EXPENSE', action: 'DELETE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(removeExpenseSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    const data = await removeExpense(parsed.output.expenseId, auth.data.schoolId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'DELETE',
      resource: 'EXPENSE',
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
