import * as v from 'valibot'
import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'
import { enrollHubWithCode } from '@/modules/sync/hubEnrollment'

const cors = { methods: 'POST, OPTIONS' }

const enrollBodySchema = v.object({
  code: v.pipe(v.string(), v.trim(), v.minLength(8), v.maxLength(64)),
  hubId: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(128)),
  publicKeyHex: v.pipe(v.string(), v.trim(), v.length(64)),
})

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

/**
 * Enrôlement d'un hub sur le cloud (T1d-suite §4.2) :
 * route publique protégée par code jetable (émis par un ADMIN) + signature Ed25519 du hub.
 */
export async function POST(request: Request) {
  const res = (body: unknown, status = 200) =>
    withCorsHeaders(request, Response.json(body, { status }), cors)

  const parsed = v.safeParse(enrollBodySchema, await request.json().catch(() => null))
  if (!parsed.success) {
    return res({ error: parsed.issues[0]?.message ?? 'Requête d’enrôlement invalide' }, 400)
  }

  const result = await enrollHubWithCode({
    code: parsed.output.code,
    hubId: parsed.output.hubId,
    publicKeyHex: parsed.output.publicKeyHex,
    timestampRaw: request.headers.get('x-hub-timestamp'),
    signatureHex: request.headers.get('x-hub-signature'),
  })

  if ('error' in result) return res({ error: result.error }, result.status)
  return res(result.data, 201)
}
