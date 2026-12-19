import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'
import { getHubIdentity, signHubNonce } from '@/lib/hub/identity'

const cors = { methods: 'GET, OPTIONS' }
const NONCE_RE = /^[A-Za-z0-9_-]{16,128}$/

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

/**
 * Identité cryptographique Ed25519 du hub (D13).
 * Route publique : appelée AVANT d'envoyer un jeton Bearer.
 * Si `?nonce=...` est fourni, le hub signe le défi `epe-hub-identity:v1:<hubId>:<nonce>`.
 */
export async function GET(request: Request) {
  const res = (body: unknown, status = 200) =>
    withCorsHeaders(request, Response.json(body, { status }), cors)

  const nonce = new URL(request.url).searchParams.get('nonce')
  if (nonce !== null) {
    if (!NONCE_RE.test(nonce)) {
      return res({ error: 'Nonce invalide (16 à 128 caractères alphanumériques/URL-safe).' }, 400)
    }
    return res(signHubNonce(nonce))
  }

  const { hubId, publicKeyHex, fingerprint, shortCode } = getHubIdentity()
  return res({ hubId, publicKeyHex, fingerprint, shortCode })
}
