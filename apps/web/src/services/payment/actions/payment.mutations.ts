'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { recordPayment } from '@/modules/finance/recordPayment'
import { cancelPayment } from '../database'
import {
  cancelPaymentSchema,
  recordPaymentSchema,
  type CancelPaymentInput,
  type RecordPaymentInput,
} from '../validation'

export async function recordPaymentAction(input: RecordPaymentInput) {
  const auth = await authAccess({ permission: { resource: 'PAYMENT', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(recordPaymentSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await recordPayment(auth.data.schoolId, auth.data.user.id, parsed.output)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'CREATE',
      resource: 'PAYMENT',
      resourceId: data.id,
      details: { receiptNumber: data.receiptNumber, amount: data.amount, method: data.method },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function cancelPaymentAction(input: CancelPaymentInput) {
  const auth = await authAccess({ permission: { resource: 'PAYMENT', action: 'APPROVE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(cancelPaymentSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await cancelPayment(
      parsed.output.paymentId,
      auth.data.schoolId,
      parsed.output.data.cancelReason,
    )
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'PAYMENT',
      resourceId: data.id,
      details: { canceled: true, cancelReason: parsed.output.data.cancelReason },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
