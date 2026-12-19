'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { closeCashSession, openCashSession } from '../database'
import {
  closeCashSessionSchema,
  openCashSessionSchema,
  type CloseCashSessionInput,
  type OpenCashSessionInput,
} from '../validation'

export async function openCashSessionAction(input: OpenCashSessionInput) {
  const auth = await authAccess({ permission: { resource: 'CASH_SESSION', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(openCashSessionSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await openCashSession(auth.data.schoolId, auth.data.user.id, parsed.output)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'CREATE',
      resource: 'CASH_SESSION',
      resourceId: data.id,
      details: { initialBalance: data.initialBalance, notes: data.notes },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function closeCashSessionAction(input: CloseCashSessionInput) {
  const auth = await authAccess({ permission: { resource: 'CASH_SESSION', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(closeCashSessionSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await closeCashSession(parsed.output.cashSessionId, auth.data.schoolId, parsed.output.data)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'CASH_SESSION',
      resourceId: data.id,
      details: {
        action: 'CLOSE',
        initialBalance: data.initialBalance,
        cashReceiptsTotal: data.cashReceiptsTotal,
        finalTheoreticalBalance: data.finalTheoreticalBalance,
        finalActualBalance: data.finalActualBalance,
        difference: data.difference,
        notes: data.notes,
      },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
