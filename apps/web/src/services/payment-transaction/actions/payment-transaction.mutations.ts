'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { reconcilePaymentTransaction } from '@/modules/finance/reconcileTransaction'
import { recordPaymentTransaction } from '../database'
import {
  reconcilePaymentTransactionSchema,
  recordPaymentTransactionSchema,
  type ReconcilePaymentTransactionInput,
  type RecordPaymentTransactionInput,
} from '../validation'

export async function recordPaymentTransactionAction(input: RecordPaymentTransactionInput) {
  const auth = await authAccess({ permission: { resource: 'PAYMENT', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(recordPaymentTransactionSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await recordPaymentTransaction({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function reconcilePaymentTransactionAction(input: ReconcilePaymentTransactionInput) {
  const auth = await authAccess({ permission: { resource: 'PAYMENT', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(reconcilePaymentTransactionSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await reconcilePaymentTransaction(
      parsed.output.transactionId,
      auth.data.schoolId,
      auth.data.user.id,
      parsed.output.data,
    )
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'PAYMENT_TRANSACTION',
      resourceId: data.transaction.id,
      details: { paymentId: data.paymentId, receiptNumber: data.receiptNumber },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
