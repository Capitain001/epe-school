'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { revokeSession } from '@/modules/member-access/manageAccess'
import { userSessionIdSchema, type UserSessionIdInput } from '../validation'

export async function revokeUserSessionAction(input: UserSessionIdInput) {
  const auth = await authAccess({ permission: { resource: 'USER', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(userSessionIdSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await revokeSession(auth.data.user.id, auth.data.schoolId, parsed.output.sessionId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'USER_SESSION',
      resourceId: data.id,
      details: { event: 'SESSION_REVOKED' },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
