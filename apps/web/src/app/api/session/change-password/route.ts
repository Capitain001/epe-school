import * as v from 'valibot'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'
import { findOtherAuthSessionIds, deleteAuthSessions } from '@/services/session/server'
import { setMustChangePassword } from '@/services/auth-user/server'
import { validatePasswordChange } from '@/services/user/policy'
import { markUserSessionsRevoked } from '@/services/user-session/server'

const cors = { methods: 'POST, OPTIONS' }
const schema = v.object({ currentPassword: v.string(), newPassword: v.string() })

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

/**
 * Seul chemin qui lève « mot de passe à changer ». Il exige le mot de passe actuel, un nouveau mot de passe
 * différent, et ferme les autres sessions du compte (le mot de passe provisoire a pu servir ailleurs).
 */
export async function POST(request: Request) {
  const reply = (body: unknown, status = 200) => withCorsHeaders(request, Response.json(body, { status }), cors)

  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return reply({ error: 'Non authentifié' }, 401)

  const parsed = v.safeParse(schema, await request.json().catch(() => null))
  if (!parsed.success) return reply({ error: 'Données invalides' }, 400)
  const { currentPassword, newPassword } = parsed.output

  const problem = validatePasswordChange(currentPassword, newPassword)
  if (problem) return reply({ error: problem }, 400)

  try {
    await auth.api.changePassword({
      headers: await headers(),
      body: { currentPassword, newPassword, revokeOtherSessions: false },
    })
  } catch {
    return reply({ error: 'Mot de passe actuel incorrect' }, 400)
  }

  await setMustChangePassword(session.user.id, false)
  const others = await findOtherAuthSessionIds(session.user.id, session.session.id)
  await deleteAuthSessions(others)
  await markUserSessionsRevoked(others, 'PASSWORD_CHANGE')
  return reply({ ok: true })
}
