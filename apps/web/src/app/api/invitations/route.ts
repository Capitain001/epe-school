import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { createInvitation } from '@/services/invitation/server'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildInvitationExpiryDate, buildInvitationUrl, canInviteRole } from '@/services/invitation/policy'
import { createInvitationSchema } from '@/services/invitation/validation'
import { getSchoolName } from '@/services/school/server'
import { deliverInvitation } from '@/modules/invitation/deliverInvitation'

export async function POST(request: Request) {
  const auth = await authAccess({ permission: { resource: 'INVITATION', action: 'CREATE' } })
  if (!auth.data) return Response.json({ error: auth.error }, { status: auth.status })
  const { schoolId, user, roles } = auth.data

  const parsed = v.safeParse(createInvitationSchema, await request.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: parsed.issues[0].message }, { status: 400 })
  if (!canInviteRole(roles, parsed.output.role)) {
    return Response.json({ error: 'Vous ne pouvez pas inviter ce rôle' }, { status: 403 })
  }
  const schoolName = await getSchoolName(schoolId)
  if (!schoolName) return Response.json({ error: 'École introuvable' }, { status: 404 })

  const invitation = await createInvitation({
    ...parsed.output,
    schoolId,
    invitedById: user.id,
    token: crypto.randomUUID(),
    expiresAt: buildInvitationExpiryDate(),
  })
  logAuditAsync({ userId: user.id, schoolId, action: 'CREATE', resource: 'INVITATION', resourceId: invitation.id })

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'
  const url = buildInvitationUrl(baseUrl, invitation.token)
  await deliverInvitation({ email: parsed.output.email, link: url, schoolName, role: parsed.output.role })
  return Response.json({ url }, { status: 201 })
}
