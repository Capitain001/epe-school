'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { applyStudentFeeDiscount, createStudentFee } from '../database'
import {
  applyStudentFeeDiscountSchema,
  createStudentFeeSchema,
  type ApplyStudentFeeDiscountInput,
  type CreateStudentFeeInput,
} from '../validation'

export async function createStudentFeeAction(input: CreateStudentFeeInput) {
  const auth = await authAccess({ permission: { resource: 'FEE', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createStudentFeeSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await createStudentFee({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function applyStudentFeeDiscountAction(input: ApplyStudentFeeDiscountInput) {
  const auth = await authAccess({ permission: { resource: 'DISCOUNT', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(applyStudentFeeDiscountSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await applyStudentFeeDiscount(parsed.output.studentFeeId, auth.data.schoolId, parsed.output.data)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'STUDENT_FEE',
      resourceId: data.id,
      details: { discount: data.discount, discountPolicyId: data.discountPolicyId },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
