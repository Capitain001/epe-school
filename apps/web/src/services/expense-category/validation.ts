import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import { EXPENSE_CATEGORY_LIMITS } from './constants'
import type { CreateExpenseCategoryData, UpdateExpenseCategoryData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))

export const createExpenseCategorySchema = v.object({
  name: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, 'Nom de catégorie requis'),
    v.maxLength(EXPENSE_CATEGORY_LIMITS.MAX_NAME_LENGTH),
  ),
  description: v.optional(
    v.pipe(v.string(), v.trim(), v.maxLength(EXPENSE_CATEGORY_LIMITS.MAX_DESCRIPTION_LENGTH)),
  ),
} satisfies Record<keyof CreateExpenseCategoryData, unknown>)

export type CreateExpenseCategoryInput = v.InferInput<typeof createExpenseCategorySchema>
export type CreateExpenseCategoryOutput = v.InferOutput<typeof createExpenseCategorySchema>

export const updateExpenseCategoryDataSchema = v.object({
  name: v.optional(
    v.pipe(
      v.string(),
      v.trim(),
      v.minLength(1, 'Nom de catégorie requis'),
      v.maxLength(EXPENSE_CATEGORY_LIMITS.MAX_NAME_LENGTH),
    ),
  ),
  description: v.optional(
    v.nullable(
      v.pipe(v.string(), v.trim(), v.maxLength(EXPENSE_CATEGORY_LIMITS.MAX_DESCRIPTION_LENGTH)),
    ),
  ),
} satisfies Record<keyof UpdateExpenseCategoryData, unknown>)

export type UpdateExpenseCategoryDataInput = v.InferInput<typeof updateExpenseCategoryDataSchema>
export type UpdateExpenseCategoryDataOutput = v.InferOutput<typeof updateExpenseCategoryDataSchema>

export const updateExpenseCategorySchema = validateWithId(
  'expenseCategoryId',
  updateExpenseCategoryDataSchema,
)

export type UpdateExpenseCategoryInput = v.InferInput<typeof updateExpenseCategorySchema>
export type UpdateExpenseCategoryOutput = v.InferOutput<typeof updateExpenseCategorySchema>

export const removeExpenseCategorySchema = v.object({ expenseCategoryId: id })
export type RemoveExpenseCategoryInput = v.InferInput<typeof removeExpenseCategorySchema>
