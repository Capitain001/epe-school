'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getPaymentTransactions } from '../database'
import { paymentTransactionsFilterSchema } from '../validation'

export async function getPaymentTransactionsAction(status?: 'RECEIVED' | 'MATCHED' | 'UNMATCHED' | 'REFUNDED') {
  const auth = await authAccess({ permission: { resource: 'PAYMENT', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const filter = v.safeParse(paymentTransactionsFilterSchema, status)
  if (!filter.success) return { error: filter.issues[0]?.message ?? 'Statut invalide' }

  try {
    return { data: await getPaymentTransactions(auth.data.schoolId, filter.output) }
  } catch (error) {
    return buildError(error)
  }
}
