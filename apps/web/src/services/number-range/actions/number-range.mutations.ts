'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { consumeNextFromRange, issueNumberRange } from '../database'
import {
  consumeNumberRangeSchema,
  issueNumberRangeSchema,
  type ConsumeNumberRangeInput,
  type IssueNumberRangeInput,
} from '../validation'

export async function issueNumberRangeAction(input: IssueNumberRangeInput) {
  const auth = await authAccess({ roles: ['ADMIN', 'DIRECTOR'] })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(issueNumberRangeSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await issueNumberRange({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function consumeNumberRangeAction(input: ConsumeNumberRangeInput) {
  const auth = await authAccess({ roles: ['ADMIN', 'DIRECTOR'] })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(consumeNumberRangeSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await consumeNextFromRange({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}
