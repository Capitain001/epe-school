// src/app/api/auth/desktop-handoff/route.ts
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { createDesktopHandoffCode } from '@/lib/auth/desktopHandoffStore'
import { getActiveUserSchools } from '@/services/user-school/server'

export async function POST() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) {
    return Response.json({ error: 'Non authentifié' }, { status: 401 })
  }

  const activeSchoolId = session.session.activeSchoolId
  if (!activeSchoolId) {
    return Response.json({ error: 'Aucune école active' }, { status: 400 })
  }

  const schools = await getActiveUserSchools(session.user.id)
  const matched = schools.find((entry) => entry.school.id === activeSchoolId)
  if (!matched) {
    return Response.json({ error: 'Accès refusé à cette école' }, { status: 403 })
  }

  const code = createDesktopHandoffCode({
    token: session.session.token,
    userId: session.user.id,
    schoolId: matched.school.id,
    schoolName: matched.school.name,
  })

  return Response.json({ code })
}
