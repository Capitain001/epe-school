'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { createDisciplineSanction, markSanctionGuardianNotified } from '../database'
import {
  createDisciplineSanctionSchema,
  sanctionIdSchema,
  type CreateDisciplineSanctionInput,
  type SanctionIdInput,
} from '../validation'

export async function createDisciplineSanctionAction(input: CreateDisciplineSanctionInput) {
  const auth = await authAccess({ permission: { resource: 'DISCIPLINE', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createDisciplineSanctionSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await createDisciplineSanction({ ...parsed.output, schoolId: auth.data.schoolId })
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'CREATE',
      resource: 'DISCIPLINE_SANCTION',
      resourceId: data.id,
      details: { incidentId: data.incidentId, type: data.type },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function markSanctionGuardianNotifiedAction(input: SanctionIdInput) {
  const auth = await authAccess({ permission: { resource: 'DISCIPLINE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(sanctionIdSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    const data = await markSanctionGuardianNotified(parsed.output.sanctionId, auth.data.schoolId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'DISCIPLINE_SANCTION',
      resourceId: data.id,
      details: { notifiedGuardianAt: data.notifiedGuardianAt },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
