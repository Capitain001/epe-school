import * as v from 'valibot'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { getPendingInvitationByToken } from '@/services/invitation/server'
import { getSchoolName } from '@/services/school/server'
import { acceptInvitationRequestSchema, invitationTokenSchema } from '@/services/invitation/validation'
import { createAccount, rollbackCreatedAccount } from '@/modules/registration/createAccount'
import { acceptInvitationForUser } from '@/modules/invitation/acceptInvitationForUser'

const invalid = () => Response.json({ error: 'Invitation invalide ou expirée' }, { status: 404 })

/** Connecté : rattache le compte. Non connecté : crée le compte puis rattache. */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const token = v.safeParse(invitationTokenSchema, (await params).token)
  const invitation = token.success ? await getPendingInvitationByToken(token.output) : null
  if (!token.success || !invitation || !(await getSchoolName(invitation.schoolId))) return invalid()

  const session = await auth.api.getSession({ headers: await headers() })
  if (session) {
    if (session.user.email.toLowerCase() !== invitation.email.toLowerCase()) {
      return Response.json({ error: 'Invitation destinée à un autre compte' }, { status: 403 })
    }
    const accepted = await acceptInvitationForUser(token.output, invitation, session.user.id)
    return accepted ? Response.json({ schoolId: invitation.schoolId }) : invalid()
  }

  const parsed = v.safeParse(acceptInvitationRequestSchema, await request.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: parsed.issues[0].message }, { status: 400 })

  // Invitation d'une personne déjà connue (créée sans compte) : le compte s'attache à elle, pas de doublon de User.
  const created = await createAccount(
    { ...parsed.output.account, email: invitation.email },
    { existingUserId: invitation.userId ?? undefined },
  )
  if (!created) return Response.json({ error: 'Compte existant : connectez-vous pour accepter' }, { status: 409 })

  try {
    if (await acceptInvitationForUser(token.output, invitation, created.userId)) {
      return Response.json({ schoolId: invitation.schoolId }, { status: 201 })
    }
  } catch (error) {
    await rollbackCreatedAccount(created)
    throw error
  }
  await rollbackCreatedAccount(created)
  return invalid()
}
