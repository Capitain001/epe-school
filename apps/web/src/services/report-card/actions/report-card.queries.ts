'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getReportCards } from '../database'
import { reportCardsFilterSchema, type ReportCardsFilterInput } from '../validation'

export async function getReportCardsAction(filter?: ReportCardsFilterInput) {
  const auth = await authAccess({ permission: { resource: 'REPORT_CARD', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(reportCardsFilterSchema, filter)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Filtre invalide' }

  try {
    return { data: await getReportCards(auth.data.schoolId, parsed.output) }
  } catch (error) {
    return buildError(error)
  }
}
