import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'
import { buildError } from '@/utils/server/error'
import { buildDocumentContentDisposition, DOWNLOAD_SECURITY_HEADERS } from '@/services/document/files.policy'
import type { DocumentExtension } from '@/lib/storage/storageKeys'
import { readDocumentFile } from '@/modules/document/readDocumentFile'

// Transport seulement : le téléchargement se fait par identifiant (jamais par chemin) ; le droit se décide sur la ligne.
// Une ligne d'une autre école, supprimée ou inconnue répond 404 (pas 403 : on ne révèle pas l'existence).
const cors = { methods: 'GET, OPTIONS' }
type Context = { params: Promise<{ documentId: string }> }

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

export async function GET(request: Request, { params }: Context) {
  const json = (body: unknown, status = 200) => withCorsHeaders(request, Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } }), cors)
  const auth = await authAccess({ permission: { resource: 'DOCUMENT', action: 'READ' } })
  if (!auth.data) return json({ error: auth.error }, auth.status)
  const documentId = v.safeParse(v.pipe(v.string(), v.uuid()), (await params).documentId)
  if (!documentId.success) return json({ error: 'Document introuvable' }, 404)

  try {
    const result = await readDocumentFile({ userId: auth.data.user.id, schoolId: auth.data.schoolId }, documentId.output)
    if ('error' in result) return json({ error: result.error }, result.status)
    const { bytes, name, mimeType, extension } = result.data
    return withCorsHeaders(
      request,
      new Response(Buffer.from(bytes), {
        headers: {
          'Content-Type': mimeType,
          'Content-Length': String(bytes.length),
          'Content-Disposition': buildDocumentContentDisposition(name, extension as DocumentExtension),
          ...DOWNLOAD_SECURITY_HEADERS,
        },
      }),
      cors,
    )
  } catch (error) {
    console.error('documents', error)
    return json(buildError(error), 400)
  }
}
