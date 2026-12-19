import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import type { CreateExpenseCategoryOutput, UpdateExpenseCategoryDataOutput } from '../validation'

export async function createExpenseCategory(
  schoolId: string,
  input: CreateExpenseCategoryOutput,
) {
  const existing = await prisma.expenseCategory.findFirst({
    where: {
      schoolId,
      deletedAt: null,
      name: { equals: input.name, mode: 'insensitive' },
    },
    select: { id: true },
  })
  if (existing) {
    throw new AppError({
      message: 'Une catégorie de dépense porte déjà ce nom.',
      code: ERROR_CODES.CONFLICT,
    })
  }

  const created = await prisma.expenseCategory.create({
    data: {
      schoolId,
      name: input.name,
      description: input.description || null,
    },
    select: { id: true, name: true, description: true, createdAt: true },
  })

  invalidateEvent('EXPENSE_CATEGORY_CREATED', schoolId)
  return created
}

export async function updateExpenseCategory(
  expenseCategoryId: string,
  schoolId: string,
  input: UpdateExpenseCategoryDataOutput,
) {
  const current = await prisma.expenseCategory.findFirst({
    where: { id: expenseCategoryId, schoolId, deletedAt: null },
    select: { id: true },
  })
  if (!current) {
    throw new AppError({
      message: 'Catégorie de dépense introuvable.',
      code: ERROR_CODES.NOT_FOUND,
    })
  }

  if (input.name !== undefined) {
    const duplicate = await prisma.expenseCategory.findFirst({
      where: {
        schoolId,
        deletedAt: null,
        id: { not: expenseCategoryId },
        name: { equals: input.name, mode: 'insensitive' },
      },
      select: { id: true },
    })
    if (duplicate) {
      throw new AppError({
        message: 'Une autre catégorie de dépense porte déjà ce nom.',
        code: ERROR_CODES.CONFLICT,
      })
    }
  }

  const updated = await prisma.expenseCategory.update({
    where: { id: expenseCategoryId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description || null } : {}),
    },
    select: { id: true, name: true, description: true, createdAt: true },
  })

  invalidateEvent('EXPENSE_CATEGORY_UPDATED', schoolId, expenseCategoryId)
  return updated
}

export async function removeExpenseCategory(expenseCategoryId: string, schoolId: string) {
  const current = await prisma.expenseCategory.findFirst({
    where: { id: expenseCategoryId, schoolId, deletedAt: null },
    select: { id: true },
  })
  if (!current) {
    throw new AppError({
      message: 'Catégorie de dépense introuvable.',
      code: ERROR_CODES.NOT_FOUND,
    })
  }

  const linkedCount = await prisma.expense.count({
    where: { schoolId, categoryId: expenseCategoryId, deletedAt: null },
  })
  if (linkedCount > 0) {
    throw new AppError({
      message: `Impossible de supprimer cette catégorie : ${linkedCount} dépense(s) active(s) y sont rattachées.`,
      code: ERROR_CODES.CONFLICT,
    })
  }

  const removed = await prisma.expenseCategory.update({
    where: { id: expenseCategoryId },
    data: { deletedAt: new Date() },
    select: { id: true, name: true },
  })

  invalidateEvent('EXPENSE_CATEGORY_REMOVED', schoolId, expenseCategoryId)
  return removed
}
