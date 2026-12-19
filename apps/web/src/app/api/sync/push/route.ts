import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'
import { executeSyncPushBatch, syncPushBatchSchema } from '@/modules/sync/pushRegistry'

const cors = { methods: 'POST, OPTIONS' }

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

export async function POST(request: Request) {
  const res = (body: unknown, status = 200) =>
    withCorsHeaders(request, Response.json(body, { status }), cors)

  // D7b : la route authentifie la session ; chaque handler vérifie sa permission RBAC.
  const auth = await authAccess()
  if (!auth.data) return res({ error: auth.error }, auth.status)

  const batch = v.safeParse(syncPushBatchSchema, await request.json().catch(() => null))
  if (!batch.success) return res({ error: 'Données invalides' }, 400)

  const { schoolId, user } = auth.data
  if (request.headers.get('x-local-school-id') !== schoolId) {
    return res({ error: 'École active différente' }, 409)
  }

  const deviceId = request.headers.get('x-device-id')?.trim() || `user:${user.id}`
  const results = await executeSyncPushBatch({
    schoolId,
    userId: user.id,
    deviceId,
    operations: batch.output.operations,
  })
  return res({ results })
}
