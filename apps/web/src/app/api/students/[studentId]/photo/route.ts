import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'
import { buildError } from '@/utils/server/error'
import { readPhotoForm } from '@/lib/avatars/form'
import { removeStudentPhoto, replaceStudentPhoto } from '@/modules/student/studentPhoto'

// Transport seulement : session et droit, lecture du multipart, appel du module, réponse. La logique est dans modules/student/studentPhoto.ts.
// POST : champs `full` et `thumb` (recadrés en carré par le client) ; DELETE : retire la photo. Droit : STUDENT / UPDATE.
const cors = { methods: 'POST, DELETE, OPTIONS' }
const studentIdSchema = v.pipe(v.string(), v.uuid())
type Context = { params: Promise<{ studentId: string }> }

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

async function handle(request: Request, { params }: Context, run: (actor: { userId: string; schoolId: string }, studentId: string) => Promise<unknown>) {
  const res = (body: unknown, status = 200) => withCorsHeaders(request, Response.json(body, { status }), cors)
  const auth = await authAccess({ permission: { resource: 'STUDENT', action: 'UPDATE' } })
  if (!auth.data) return res({ error: auth.error }, auth.status)
  const studentId = v.safeParse(studentIdSchema, (await params).studentId)
  if (!studentId.success) return res({ error: 'Identifiant invalide' }, 400)

  try {
    const result = (await run({ userId: auth.data.user.id, schoolId: auth.data.schoolId }, studentId.output)) as { error?: string; status?: number }
    return result.error ? res({ error: result.error }, result.status ?? 400) : res(result)
  } catch (error) {
    console.error('student photo', error)
    return res(buildError(error), 400)
  }
}

export async function POST(request: Request, context: Context) {
  return handle(request, context, async (actor, studentId) => {
    const form = await readPhotoForm(request)
    return 'files' in form ? replaceStudentPhoto(actor, studentId, form.files) : form
  })
}

export async function DELETE(request: Request, context: Context) {
  return handle(request, context, removeStudentPhoto)
}
