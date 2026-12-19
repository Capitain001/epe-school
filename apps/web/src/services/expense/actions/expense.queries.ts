'use server'

import * as v from 'valibot'
import { getTreasurySummary } from '@/modules/finance/treasurySummary'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getExpenses } from '../database'
import {
  listExpensesSchema,
  treasurySummarySchema,
  type ListExpensesInput,
  type TreasurySummaryInput,
} from '../validation'

export async function getExpensesAction(input?: ListExpensesInput) {
  const auth = await authAccess({ permission: { resource: 'EXPENSE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(listExpensesSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Filtres invalides' }

  try {
    return { data: await getExpenses(auth.data.schoolId, parsed.output) }
  } catch (error) {
    return buildError(error)
  }
}

export async function getTreasurySummaryAction(input: TreasurySummaryInput) {
  const auth = await authAccess({ permission: { resource: 'EXPENSE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(treasurySummarySchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Période invalide' }

  try {
    return {
      data: await getTreasurySummary(auth.data.schoolId, parsed.output.from, parsed.output.to),
    }
  } catch (error) {
    return buildError(error)
  }
}
