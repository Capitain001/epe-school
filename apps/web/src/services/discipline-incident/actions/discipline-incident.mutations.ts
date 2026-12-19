'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { createDisciplineIncident, removeDisciplineIncident } from '../database'
import {
  createDisciplineIncidentSchema,
  removeDisciplineIncidentSchema,
  type CreateDisciplineIncidentInput,
  type RemoveDisciplineIncidentInput,
} from '../validation'

export async function createDisciplineIncidentAction(input: CreateDisciplineIncidentInput) {
  const auth = await authAccess({ permission: { resource: 'DISCIPLINE', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createDisciplineIncidentSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await createDisciplineIncident({
      ...parsed.output,
      schoolId: auth.data.schoolId,
      reportedById: auth.data.user.id,
    })
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'CREATE',
      resource: 'DISCIPLINE_INCIDENT',
      resourceId: data.id,
      details: { severity: data.severity, enrollmentId: data.enrollmentId },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function removeDisciplineIncidentAction(input: RemoveDisciplineIncidentInput) {
  const auth = await authAccess({ permission: { resource: 'DISCIPLINE', action: 'DELETE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(removeDisciplineIncidentSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    const data = await removeDisciplineIncident(parsed.output.incidentId, auth.data.schoolId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'DELETE',
      resource: 'DISCIPLINE_INCIDENT',
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
