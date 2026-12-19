import { authAccess } from '@/services/auth'
import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'
import { buildError } from '@/utils/server/error'
import { readDocumentForm } from '@/lib/storage/documentForm'
import { storeDocumentFile } from '@/modules/document/storeDocumentFile'

// Transport seulement : session, lecture du multipart, appel du module (qui décide du droit : DOCUMENT + ressource rattachée).
// POST : champs `resourceType`, `resourceId`, `type` (facultatif) et `file`.
const cors = { methods: 'POST, OPTIONS' }

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

export async function POST(request: Request) {
  const res = (body: unknown, status = 200) => withCorsHeaders(request, Response.json(body, { status }), cors)
  const auth = await authAccess({ permission: { resource: 'DOCUMENT', action: 'CREATE' } })
  if (!auth.data) return res({ error: auth.error }, auth.status)

  try {
    const form = await readDocumentForm(request)
    if ('error' in form) return res({ error: form.error }, form.status)
    const result = await storeDocumentFile(
      { userId: auth.data.user.id, schoolId: auth.data.schoolId },
      { ...form.fields, name: form.name, bytes: form.bytes },
    )
    return 'error' in result ? res({ error: result.error }, result.status) : res(result, 201)
  } catch (error) {
    console.error('documents', error)
    return res(buildError(error), 400)
  }
}
