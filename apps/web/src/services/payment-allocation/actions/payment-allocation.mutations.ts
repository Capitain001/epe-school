'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { transferPaymentAllocation } from '../database'
import { transferPaymentAllocationSchema, type TransferPaymentAllocationInput } from '../validation'

export async function transferPaymentAllocationAction(input: TransferPaymentAllocationInput) {
  const auth = await authAccess({ permission: { resource: 'PAYMENT', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(transferPaymentAllocationSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await transferPaymentAllocation(parsed.output.allocationId, auth.data.schoolId, parsed.output.data)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'PAYMENT_ALLOCATION',
      resourceId: data.id,
      details: {
        paymentId: data.paymentId,
        fromStudentFeeId: data.previousStudentFeeId,
        toStudentFeeId: data.studentFeeId,
        amount: data.amount,
      },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
