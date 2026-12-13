//src\app\api\session\active-school\route.ts
import * as v from 'valibot'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { getActiveUserSchools } from '@/services/user-school/server'
import { updateSessionActiveSchool } from '@/services/session/server'

const activeSchoolSchema = v.object({ schoolId: v.pipe(v.string(), v.uuid()) })

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return Response.json({ error: 'Non authentifié' }, { status: 401 })
  return Response.json({ schools: await getActiveUserSchools(session.user.id) })
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return Response.json({ error: 'Non authentifié' }, { status: 401 })

  const parsed = v.safeParse(activeSchoolSchema, await request.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: 'Données invalides' }, { status: 400 })

  const { schoolId } = parsed.output
  const schools = await getActiveUserSchools(session.user.id)
  if (!schools.some((s) => s.school.id === schoolId)) {
    return Response.json({ error: 'Accès refusé' }, { status: 403 })
  }
  await updateSessionActiveSchool(session.session.id, session.user.id, schoolId)
  return Response.json({ schoolId })
}
