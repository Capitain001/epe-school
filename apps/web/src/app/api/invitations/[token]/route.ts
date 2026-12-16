import * as v from 'valibot'
import { getPendingInvitationByToken } from '@/services/invitation/server'
import { getSchoolName } from '@/services/school/server'
import { authUserExistsByEmail } from '@/services/auth-user/server'
import { invitationTokenSchema } from '@/services/invitation/validation'

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const token = v.safeParse(invitationTokenSchema, (await params).token)
  const invitation = token.success ? await getPendingInvitationByToken(token.output) : null
  const schoolName = invitation ? await getSchoolName(invitation.schoolId) : null
  if (!invitation || !schoolName) return Response.json({ error: 'Invitation invalide ou expirée' }, { status: 404 })

  const hasAccount = await authUserExistsByEmail(invitation.email)
  const expiresAt = invitation.expiresAt?.toISOString() ?? null
  return Response.json({ email: invitation.email, role: invitation.role, schoolName, expiresAt, hasAccount })
}
