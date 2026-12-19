'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { findOpenCashSessionForCashier, getCashSessions } from '../database'
import { listCashSessionsSchema, type ListCashSessionsInput } from '../validation'

export async function getCashSessionsAction(input?: ListCashSessionsInput) {
  const auth = await authAccess({ permission: { resource: 'CASH_SESSION', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(listCashSessionsSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Filtres invalides' }

  try {
    return { data: await getCashSessions(auth.data.schoolId, parsed.output) }
  } catch (error) {
    return buildError(error)
  }
}

export async function getOpenCashSessionAction() {
  const auth = await authAccess({ permission: { resource: 'CASH_SESSION', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  try {
    return { data: await findOpenCashSessionForCashier(auth.data.schoolId, auth.data.user.id) }
  } catch (error) {
    return buildError(error)
  }
}
