//src\app\api\session\active-school\route.ts
import * as v from 'valibot'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'
import { getActiveUserSchools } from '@/services/user-school/server'
import { updateSessionActiveSchool } from '@/services/session/server'
import { attachUserSessionToSchool } from '@/services/user-session/server'

const activeSchoolSchema = v.object({ schoolId: v.pipe(v.string(), v.uuid()) })
const cors = { methods: 'GET, POST, OPTIONS' }

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return withCorsHeaders(request, Response.json({ error: 'Non authentifié' }, { status: 401 }), cors)
  return withCorsHeaders(request, Response.json({ schools: await getActiveUserSchools(session.user.id) }), cors)
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return withCorsHeaders(request, Response.json({ error: 'Non authentifié' }, { status: 401 }), cors)

  if (session.user.mustChangePassword) {
    return withCorsHeaders(request, Response.json({ error: 'Changement de mot de passe requis' }, { status: 403 }), cors)
  }

  const parsed = v.safeParse(activeSchoolSchema, await request.json().catch(() => null))
  if (!parsed.success) return withCorsHeaders(request, Response.json({ error: 'Données invalides' }, { status: 400 }), cors)

  const { schoolId } = parsed.output
  const schools = await getActiveUserSchools(session.user.id)
  if (!schools.some((s) => s.school.id === schoolId)) {
    return withCorsHeaders(request, Response.json({ error: 'Accès refusé' }, { status: 403 }), cors)
  }
  await updateSessionActiveSchool(session.session.id, session.user.id, schoolId)
  await attachUserSessionToSchool(session.session.id, session.user.id, schoolId)
  return withCorsHeaders(request, Response.json({ schoolId }), cors)
}
