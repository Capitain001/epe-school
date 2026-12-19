'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { publishReportCard } from '@/modules/evaluation/publishReportCard'
import { revokeReportCard } from '../database'
import {
  publishReportCardSchema,
  revokeReportCardSchema,
  type PublishReportCardInput,
  type RevokeReportCardInput,
} from '../validation'

export async function publishReportCardAction(input: PublishReportCardInput) {
  const auth = await authAccess({ permission: { resource: 'REPORT_CARD', action: 'APPROVE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(publishReportCardSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await publishReportCard(auth.data.schoolId, parsed.output)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'CREATE',
      resource: 'REPORT_CARD',
      resourceId: data.id,
      details: { version: data.version, termId: data.termId },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function revokeReportCardAction(input: RevokeReportCardInput) {
  const auth = await authAccess({ permission: { resource: 'REPORT_CARD', action: 'APPROVE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(revokeReportCardSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await revokeReportCard(
      parsed.output.reportCardId,
      auth.data.schoolId,
      parsed.output.data.revokeReason,
    )
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'REPORT_CARD',
      resourceId: data.id,
      details: { status: 'REVOKED', revokeReason: parsed.output.data.revokeReason },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
