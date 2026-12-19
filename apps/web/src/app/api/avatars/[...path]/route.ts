import { authAccess } from '@/services/auth'
import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'
import { readAvatar } from '@/modules/avatar/readAvatar'

// Transport seulement. GET /api/avatars/<chemin d'avatar>?size=thumb|full, réservé aux membres de l'école propriétaire.
// Le chemin est versionné : le contenu est immuable, donc cache sans limite.
const cors = { methods: 'GET, OPTIONS' }

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const res = (body: unknown, status = 200) => withCorsHeaders(request, Response.json(body, { status }), cors)
  const auth = await authAccess()
  if (!auth.data) return res({ error: auth.error }, auth.status)

  const size = new URL(request.url).searchParams.get('size') === 'thumb' ? 'thumb' : 'full'
  const avatar = await readAvatar(auth.data.schoolId, (await params).path.join('/'), size)
  if (!avatar) return res({ error: 'Photo introuvable' }, 404)

  return withCorsHeaders(
    request,
    new Response(avatar.bytes as BodyInit, {
      headers: { 'Content-Type': avatar.mime, 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
    }),
    cors,
  )
}
