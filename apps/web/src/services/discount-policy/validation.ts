import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import { DISCOUNT_KINDS } from './constants'
import type { CreateDiscountPolicyData, UpdateDiscountPolicyData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))

export const createDiscountPolicySchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.minLength(1, 'Nom requis'), v.maxLength(120)),
  kind: v.picklist(DISCOUNT_KINDS, 'Type de remise invalide'),
  value: v.pipe(v.number(), v.minValue(0, 'Valeur invalide')),
} satisfies Record<keyof CreateDiscountPolicyData, unknown>)

export type CreateDiscountPolicyInput = v.InferInput<typeof createDiscountPolicySchema>
export type CreateDiscountPolicyOutput = v.InferOutput<typeof createDiscountPolicySchema>

export const updateDiscountPolicyDataSchema = v.object({
  name: v.optional(v.pipe(v.string(), v.trim(), v.minLength(1, 'Nom requis'), v.maxLength(120))),
  kind: v.optional(v.picklist(DISCOUNT_KINDS, 'Type de remise invalide')),
  value: v.optional(v.pipe(v.number(), v.minValue(0, 'Valeur invalide'))),
} satisfies Record<keyof UpdateDiscountPolicyData, unknown>)

export type UpdateDiscountPolicyDataInput = v.InferInput<typeof updateDiscountPolicyDataSchema>
export type UpdateDiscountPolicyDataOutput = v.InferOutput<typeof updateDiscountPolicyDataSchema>

export const updateDiscountPolicySchema = validateWithId('discountPolicyId', updateDiscountPolicyDataSchema)

export type UpdateDiscountPolicyInput = v.InferInput<typeof updateDiscountPolicySchema>
export type UpdateDiscountPolicyOutput = v.InferOutput<typeof updateDiscountPolicySchema>

export const removeDiscountPolicySchema = v.object({ discountPolicyId: id })
export type RemoveDiscountPolicyInput = v.InferInput<typeof removeDiscountPolicySchema>
