import * as v from 'valibot'
import { accountSchema } from '@/services/user/validation'
import { registerSchoolSchema } from '@/services/school/validation'
import { registerSchoolWithOwner } from '@/modules/registration/registerSchoolWithOwner'

const registerSchema = v.object({ account: accountSchema, school: registerSchoolSchema })

export async function POST(request: Request) {
  const parsed = v.safeParse(registerSchema, await request.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: parsed.issues[0].message }, { status: 400 })

  const result = await registerSchoolWithOwner(parsed.output.account, parsed.output.school)
  if (!result.data) return Response.json({ error: result.error }, { status: 409 })
  // Le client enchaîne : sign-in puis choix de l'école active.
  return Response.json(result.data, { status: 201 })
}
