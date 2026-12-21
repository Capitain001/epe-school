import * as v from 'valibot'
import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'
import { authAccess } from '@/services/auth'
import {
  activateHubEnrollmentForSchool,
  issueHubEnrollmentCode,
  listSchoolHubEnrollments,
  revokeHubEnrollmentForSchool,
} from '@/modules/sync/hubEnrollment'

const cors = { methods: 'GET, POST, PATCH, OPTIONS' }

const patchSchema = v.object({
  hubId: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(128)),
  action: v.picklist(['ACTIVATE', 'REVOKE']),
})

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

/** Liste les hubs enrôlés de l'école active (ADMIN uniquement). */
export async function GET(request: Request) {
  const res = (body: unknown, status = 200) =>
    withCorsHeaders(request, Response.json(body, { status }), cors)

  const auth = await authAccess({ roles: ['ADMIN'] })
  if (!auth.data) return res({ error: auth.error }, auth.status)

  const enrollments = await listSchoolHubEnrollments(auth.data.schoolId)
  return res({ enrollments })
}

/** Génère un code d'enrôlement jetable (15 min) pour l'école active (ADMIN uniquement). */
export async function POST(request: Request) {
  const res = (body: unknown, status = 200) =>
    withCorsHeaders(request, Response.json(body, { status }), cors)

  const auth = await authAccess({ roles: ['ADMIN'] })
  if (!auth.data) return res({ error: auth.error }, auth.status)

  const issued = await issueHubEnrollmentCode({
    schoolId: auth.data.schoolId,
    createdById: auth.data.user.id,
  })
  return res({ code: issued.code, expiresAt: issued.expiresAt.toISOString() }, 201)
}

/** Active ou révoque un hub de l'école active (ADMIN uniquement). */
export async function PATCH(request: Request) {
  const res = (body: unknown, status = 200) =>
    withCorsHeaders(request, Response.json(body, { status }), cors)

  const auth = await authAccess({ roles: ['ADMIN'] })
  if (!auth.data) return res({ error: auth.error }, auth.status)

  const parsed = v.safeParse(patchSchema, await request.json().catch(() => null))
  if (!parsed.success) return res({ error: parsed.issues[0]?.message ?? 'Action invalide' }, 400)

  const result =
    parsed.output.action === 'ACTIVATE'
      ? await activateHubEnrollmentForSchool(auth.data.schoolId, parsed.output.hubId)
      : await revokeHubEnrollmentForSchool(auth.data.schoolId, parsed.output.hubId)

  if ('error' in result) return res({ error: result.error }, result.status)
  return res(result.data)
}
