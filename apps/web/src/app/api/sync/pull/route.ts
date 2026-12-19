import { authAccess } from '@/services/auth'
import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'
import { parsePullQueryParams } from '@/modules/sync/pullPolicy'
import { pullSyncChanges } from '@/modules/sync/pullSyncChanges'

const cors = { methods: 'GET, OPTIONS' }

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

export async function GET(request: Request) {
  const res = (body: unknown, status = 200) =>
    withCorsHeaders(request, Response.json(body, { status }), cors)

  const auth = await authAccess({ ownershipRoles: ['TEACHER'], roles: ['TEACHER'] })
  if (!auth.data) return res({ error: auth.error }, auth.status)
  const { schoolId, user, isOwnershipScoped } = auth.data

  const localSchoolId = request.headers.get('x-local-school-id')
  if (localSchoolId && localSchoolId !== schoolId) {
    return res({ error: 'École active différente' }, 409)
  }

  const params = new URL(request.url).searchParams
  const parsed = parsePullQueryParams(params.get('since'), params.get('limit'))
  if (!parsed.ok) return res({ error: parsed.reason }, 400)

  const data = await pullSyncChanges(
    { schoolId, userId: user.id, isOwnershipScoped },
    parsed.value.since,
    parsed.value.limit,
  )
  return res(data)
}
