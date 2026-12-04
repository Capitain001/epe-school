import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { getSchoolTimezone } from '@/services/school/server'
import { getTodayInTimezone } from '@/services/attendance/policy'
import { recordAttendanceSchema, syncAttendanceBatchSchema } from '@/services/attendance/validation'
import { applyAttendanceOperation } from '@/modules/attendance-sync/applyAttendanceOperation'

export async function POST(request: Request) {
  const auth = await authAccess({
    permission: { resource: 'ATTENDANCE', action: 'CREATE' },
    ownershipRoles: ['TEACHER'],
  })
  if (!auth.data) return Response.json({ error: auth.error }, { status: auth.status })

  const batch = v.safeParse(syncAttendanceBatchSchema, await request.json().catch(() => null))
  if (!batch.success) return Response.json({ error: 'Données invalides' }, { status: 400 })

  const { schoolId, user, isOwnershipScoped } = auth.data
  // L'app indique l'école de sa base locale : refus si l'école active a changé.
  if (request.headers.get('x-local-school-id') !== schoolId) {
    return Response.json({ error: 'École active différente' }, { status: 409 })
  }

  const today = getTodayInTimezone(await getSchoolTimezone(schoolId))
  const actor = { schoolId, userId: user.id, isOwnershipScoped, today }
  const results = []

  for (const { operationId, payload } of batch.output.operations) {
    const parsed = v.safeParse(recordAttendanceSchema, payload)
    if (!parsed.success) {
      results.push({ operationId, rejectedReason: 'Données invalides' })
      continue
    }
    try {
      results.push({ operationId, ...(await applyAttendanceOperation(actor, parsed.output)) })
    } catch (error) {
      // Panne technique : pas de résultat, l'app renverra l'opération.
      console.error('sync attendance', error)
    }
  }
  return Response.json({ results })
}
