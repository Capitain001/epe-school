'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getCouncilDecisions } from '../database'
import { councilDecisionsFilterSchema } from '../validation'

export async function getCouncilDecisionsAction(councilId: string) {
  const auth = await authAccess({ permission: { resource: 'CLASS_COUNCIL', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(councilDecisionsFilterSchema, councilId)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    return { data: await getCouncilDecisions(auth.data.schoolId, parsed.output) }
  } catch (error) {
    return buildError(error)
  }
}
