'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { editGuardian, registerGuardian } from '@/modules/guardian/manageGuardian'
import {
  createGuardianSchema,
  updateGuardianSchema,
  type CreateGuardianInput,
  type UpdateGuardianInput,
} from '../validation'

export async function createGuardianAction(input: CreateGuardianInput) {
  const auth = await authAccess({ permission: { resource: 'GUARDIAN', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createGuardianSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await registerGuardian(auth.data.schoolId, parsed.output) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateGuardianAction(input: UpdateGuardianInput) {
  const auth = await authAccess({ permission: { resource: 'GUARDIAN', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateGuardianSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await editGuardian(parsed.output.guardianId, auth.data.schoolId, parsed.output.data) }
  } catch (error) {
    return buildError(error)
  }
}
