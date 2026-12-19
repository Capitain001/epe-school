'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { reviewAbsenceJustification } from '@/modules/attendance/reviewJustification'
import { createAbsenceJustification } from '../database'
import {
  createAbsenceJustificationSchema,
  reviewAbsenceJustificationSchema,
  type CreateAbsenceJustificationInput,
  type ReviewAbsenceJustificationInput,
} from '../validation'

export async function createAbsenceJustificationAction(input: CreateAbsenceJustificationInput) {
  const auth = await authAccess({ permission: { resource: 'ATTENDANCE', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createAbsenceJustificationSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return {
      data: await createAbsenceJustification({
        ...parsed.output,
        schoolId: auth.data.schoolId,
        submittedById: auth.data.user.id,
      }),
    }
  } catch (error) {
    return buildError(error)
  }
}

export async function reviewAbsenceJustificationAction(input: ReviewAbsenceJustificationInput) {
  const auth = await authAccess({ permission: { resource: 'ATTENDANCE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(reviewAbsenceJustificationSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await reviewAbsenceJustification(
      parsed.output.justificationId,
      auth.data.schoolId,
      auth.data.user.id,
      parsed.output.data,
    )
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'ABSENCE_JUSTIFICATION',
      resourceId: data.justification.id,
      details: { decision: parsed.output.data.decision, justifiedCount: data.justifiedCount },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
