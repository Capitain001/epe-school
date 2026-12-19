import { authAccess } from '@/services/auth'
import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'
import { getFounderOverview } from '@/modules/founder/founderOverview'

const cors = { methods: 'GET, OPTIONS' }

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

/** Vue fondateur multi-sites en lecture seule (D20). */
export async function GET(request: Request) {
  const res = (body: unknown, status = 200) =>
    withCorsHeaders(request, Response.json(body, { status }), cors)

  const auth = await authAccess({ roles: ['ADMIN', 'DIRECTOR'] })
  if (!auth.data) return res({ error: auth.error }, auth.status)

  const overview = await getFounderOverview(auth.data.user.id)
  return res(overview)
}
