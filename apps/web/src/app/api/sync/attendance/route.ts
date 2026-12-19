import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'
import { getSchoolTimezone } from '@/services/school/server'
import { getTodayInTimezone } from '@/services/attendance/policy'
import { recordAttendanceSchema, syncAttendanceBatchSchema } from '@/services/attendance/validation'
import { mapAttendanceResultToOutcome, replayResponseFromReceipt } from '@/services/sync-receipt/policy'
import { findSyncReceipt, recordSyncReceipt } from '@/services/sync-receipt/server'
import { applyAttendanceOperation } from '@/modules/attendance-sync/applyAttendanceOperation'

const cors = { methods: 'POST, OPTIONS' }

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

export async function POST(request: Request) {
  const res = (body: unknown, status = 200) => withCorsHeaders(request, Response.json(body, { status }), cors)
  const auth = await authAccess({
    permission: { resource: 'ATTENDANCE', action: 'CREATE' },
    ownershipRoles: ['TEACHER'],
  })
  if (!auth.data) return res({ error: auth.error }, auth.status)

  const batch = v.safeParse(syncAttendanceBatchSchema, await request.json().catch(() => null))
  if (!batch.success) return res({ error: 'Données invalides' }, 400)

  const { schoolId, user, isOwnershipScoped } = auth.data
  // L'app indique l'école de sa base locale : refus si l'école active a changé.
  if (request.headers.get('x-local-school-id') !== schoolId) {
    return res({ error: 'École active différente' }, 409)
  }

  const today = getTodayInTimezone(await getSchoolTimezone(schoolId))
  const deviceId = request.headers.get('x-device-id')?.trim() || `user:${user.id}`
  const actor = { schoolId, userId: user.id, isOwnershipScoped, today }
  const results = []

  for (const { operationId, payload } of batch.output.operations) {
    const existingReceipt = await findSyncReceipt(schoolId, deviceId, operationId)
    if (existingReceipt) {
      results.push({ operationId, ...replayResponseFromReceipt(existingReceipt.outcome) })
      continue
    }

    const parsed = v.safeParse(recordAttendanceSchema, payload)
    if (!parsed.success) {
      results.push({ operationId, rejectedReason: 'Données invalides' })
      continue
    }
    try {
      const outcomeResult = await applyAttendanceOperation(actor, parsed.output)
      await recordSyncReceipt({
        schoolId,
        deviceId,
        clientMutationId: operationId,
        resource: 'ATTENDANCE',
        outcome: mapAttendanceResultToOutcome(outcomeResult),
      })
      results.push({ operationId, ...outcomeResult })
    } catch (error) {
      // Panne technique : pas de résultat, l'app renverra l'opération.
      console.error('sync attendance', error)
    }
  }
  return res({ results })
}
