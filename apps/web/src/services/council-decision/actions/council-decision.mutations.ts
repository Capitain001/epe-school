'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { saveCouncilDecision } from '../database'
import { saveCouncilDecisionSchema, type SaveCouncilDecisionInput } from '../validation'

export async function saveCouncilDecisionAction(input: SaveCouncilDecisionInput) {
  const auth = await authAccess({ permission: { resource: 'CLASS_COUNCIL', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(saveCouncilDecisionSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await saveCouncilDecision({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}
