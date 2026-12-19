'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { createDiscountPolicy, removeDiscountPolicy, updateDiscountPolicy } from '../database'
import {
  createDiscountPolicySchema,
  removeDiscountPolicySchema,
  updateDiscountPolicySchema,
  type CreateDiscountPolicyInput,
  type RemoveDiscountPolicyInput,
  type UpdateDiscountPolicyInput,
} from '../validation'

export async function createDiscountPolicyAction(input: CreateDiscountPolicyInput) {
  const auth = await authAccess({ permission: { resource: 'DISCOUNT', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createDiscountPolicySchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await createDiscountPolicy({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateDiscountPolicyAction(input: UpdateDiscountPolicyInput) {
  const auth = await authAccess({ permission: { resource: 'DISCOUNT', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateDiscountPolicySchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return {
      data: await updateDiscountPolicy(parsed.output.discountPolicyId, auth.data.schoolId, parsed.output.data),
    }
  } catch (error) {
    return buildError(error)
  }
}

export async function removeDiscountPolicyAction(input: RemoveDiscountPolicyInput) {
  const auth = await authAccess({ permission: { resource: 'DISCOUNT', action: 'DELETE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(removeDiscountPolicySchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    const data = await removeDiscountPolicy(parsed.output.discountPolicyId, auth.data.schoolId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'DELETE',
      resource: 'DISCOUNT_POLICY',
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
