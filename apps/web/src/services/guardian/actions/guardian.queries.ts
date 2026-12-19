'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getGuardian, getGuardians } from '../database'
import { guardianIdSchema } from '../validation'

export async function getGuardiansAction() {
  const auth = await authAccess({ permission: { resource: 'GUARDIAN', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  try {
    return { data: await getGuardians(auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}

export async function getGuardianAction(guardianId: string) {
  const auth = await authAccess({ permission: { resource: 'GUARDIAN', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(guardianIdSchema, guardianId)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    return { data: await getGuardian(parsed.output, auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}
