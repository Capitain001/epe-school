import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { findActiveExpenseCategory } from '@/services/expense-category/server'
import { AppError } from '@/utils/server/error'
import { canActorApproveExpense, canTransitionExpense } from '../policy'
import type { CreateExpenseOutput, MarkExpensePaidOutput } from '../validation'

export async function createExpense(
  schoolId: string,
  recordedById: string,
  input: CreateExpenseOutput,
) {
  const category = await findActiveExpenseCategory(input.categoryId, schoolId)
  if (!category) {
    throw new AppError({
      message: 'Catégorie de dépense introuvable ou supprimée.',
      code: ERROR_CODES.NOT_FOUND,
    })
  }

  const created = await prisma.expense.create({
    data: {
      schoolId,
      categoryId: input.categoryId,
      amount: input.amount,
      description: input.description,
      date: input.date ?? new Date(),
      status: 'PENDING',
      recordedById,
    },
    select: {
      id: true,
      categoryId: true,
      amount: true,
      description: true,
      date: true,
      status: true,
      recordedById: true,
      approvedById: true,
      createdAt: true,
    },
  })

  invalidateEvent('EXPENSE_CREATED', schoolId)
  return { ...created, amount: Number(created.amount) }
}

export async function approveExpense(
  expenseId: string,
  schoolId: string,
  approverId: string,
) {
  const current = await prisma.expense.findFirst({
    where: { id: expenseId, schoolId, deletedAt: null },
    select: { id: true, status: true, recordedById: true },
  })
  if (!current) {
    throw new AppError({ message: 'Dépense introuvable.', code: ERROR_CODES.NOT_FOUND })
  }
  if (!canTransitionExpense(current.status, 'APPROVED')) {
    throw new AppError({
      message: `Transition invalide : impossible d’approuver une dépense en statut ${current.status}.`,
      code: ERROR_CODES.CONFLICT,
    })
  }
  if (!canActorApproveExpense(current.recordedById, approverId)) {
    throw new AppError({
      message: 'Le créateur d’une dépense ne peut pas l’approuver lui-même.',
      code: ERROR_CODES.FORBIDDEN,
    })
  }

  const updated = await prisma.expense.update({
    where: { id: expenseId },
    data: { status: 'APPROVED', approvedById: approverId },
    select: {
      id: true,
      status: true,
      amount: true,
      approvedById: true,
    },
  })

  invalidateEvent('EXPENSE_UPDATED', schoolId, expenseId)
  return { ...updated, amount: Number(updated.amount) }
}

export async function rejectExpense(
  expenseId: string,
  schoolId: string,
  approverId: string,
) {
  const current = await prisma.expense.findFirst({
    where: { id: expenseId, schoolId, deletedAt: null },
    select: { id: true, status: true, recordedById: true },
  })
  if (!current) {
    throw new AppError({ message: 'Dépense introuvable.', code: ERROR_CODES.NOT_FOUND })
  }
  if (!canTransitionExpense(current.status, 'REJECTED')) {
    throw new AppError({
      message: `Transition invalide : impossible de rejeter une dépense en statut ${current.status}.`,
      code: ERROR_CODES.CONFLICT,
    })
  }
  if (!canActorApproveExpense(current.recordedById, approverId)) {
    throw new AppError({
      message: 'Le créateur d’une dépense ne peut pas la rejeter lui-même.',
      code: ERROR_CODES.FORBIDDEN,
    })
  }

  const updated = await prisma.expense.update({
    where: { id: expenseId },
    data: { status: 'REJECTED', approvedById: approverId },
    select: {
      id: true,
      status: true,
      amount: true,
      approvedById: true,
    },
  })

  invalidateEvent('EXPENSE_UPDATED', schoolId, expenseId)
  return { ...updated, amount: Number(updated.amount) }
}

export async function markExpensePaid(
  expenseId: string,
  schoolId: string,
  data: MarkExpensePaidOutput['data'],
) {
  const current = await prisma.expense.findFirst({
    where: { id: expenseId, schoolId, deletedAt: null },
    select: { id: true, status: true },
  })
  if (!current) {
    throw new AppError({ message: 'Dépense introuvable.', code: ERROR_CODES.NOT_FOUND })
  }
  if (!canTransitionExpense(current.status, 'PAID')) {
    throw new AppError({
      message: `Transition invalide : seule une dépense approuvée (APPROVED) peut être marquée payée (actuel : ${current.status}).`,
      code: ERROR_CODES.CONFLICT,
    })
  }

  const updated = await prisma.expense.update({
    where: { id: expenseId },
    data: {
      status: 'PAID',
      ...(data.paidAt ? { date: data.paidAt } : {}),
    },
    select: {
      id: true,
      status: true,
      amount: true,
      date: true,
    },
  })

  invalidateEvent('EXPENSE_UPDATED', schoolId, expenseId)
  return { ...updated, amount: Number(updated.amount) }
}

export async function removeExpense(expenseId: string, schoolId: string) {
  const current = await prisma.expense.findFirst({
    where: { id: expenseId, schoolId, deletedAt: null },
    select: { id: true, status: true },
  })
  if (!current) {
    throw new AppError({ message: 'Dépense introuvable.', code: ERROR_CODES.NOT_FOUND })
  }
  if (current.status === 'PAID') {
    throw new AppError({
      message: 'Une dépense déjà payée ne peut pas être supprimée.',
      code: ERROR_CODES.CONFLICT,
    })
  }

  const removed = await prisma.expense.update({
    where: { id: expenseId },
    data: { deletedAt: new Date() },
    select: { id: true, status: true },
  })

  invalidateEvent('EXPENSE_REMOVED', schoolId, expenseId)
  return removed
}
