//src\app\api\register\route.ts
import * as v from 'valibot'
import { checkRateLimit } from '@vercel/firewall'
import { accountSchema } from '@/services/user/validation'
import { registerSchoolSchema } from '@/services/school/validation'
import { registerSchoolWithOwner } from '@/modules/registration/registerSchoolWithOwner'

const registerSchema = v.object({ account: accountSchema, school: registerSchoolSchema })

export async function POST(request: Request) {
  if (process.env.VERCEL === '1') {
    try {
      const { rateLimited } = await checkRateLimit('register', { request, timeout: 1_000 })
      if (rateLimited) {
        return Response.json({ error: 'Trop de tentatives, réessayez plus tard' }, { status: 429 })
      }
    } catch (error) {
      console.error('Registration rate-limit check failed', error)
      return Response.json({ error: 'Service temporairement indisponible' }, { status: 503 })
    }
  }

  const parsed = v.safeParse(registerSchema, await request.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: parsed.issues[0].message }, { status: 400 })

  if (process.env.DB_DRIVER !== 'pglite' && !process.env.DATABASE_URL) {
    console.error('School registration unavailable: DATABASE_URL is not configured')
    return Response.json(
      { error: 'Inscription indisponible : DATABASE_URL n’est pas configurée sur le serveur.' },
      { status: 503 },
    )
  }

  let result: Awaited<ReturnType<typeof registerSchoolWithOwner>>
  try {
    result = await registerSchoolWithOwner(parsed.output.account, parsed.output.school)
  } catch (error) {
    console.error('School registration failed', error)
    return Response.json(
      {
        error:
          'Impossible de finaliser l’inscription. Vérifiez la connexion à PostgreSQL et la configuration du plan STARTER.',
      },
      { status: 503 },
    )
  }
  if (!result.data) return Response.json({ error: result.error }, { status: 409 })
  // Le client enchaîne : sign-in puis choix de l'école active.
  return Response.json(result.data, { status: 201 })
}
