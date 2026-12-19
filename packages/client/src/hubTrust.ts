// Identité cryptographique Ed25519 du hub (D13) et garde IP locale / reconnexion hub_id (D14).
import * as ed from '@noble/ed25519'
import type { DiscoveredHub } from './discovery.ts'

const HEX_64 = /^[0-9a-f]{64}$/i
const HEX_128 = /^[0-9a-f]{128}$/i

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  }
  return bytes
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Garde D14 : n'autorise que les adresses réseau locales (10/8, 172.16/12,
 * 192.168/16, 169.254/16, loopback, `.local`) pour empêcher qu'une balise UDP
 * ou un QR malveillant ne redirige l'appareil vers un serveur public.
 */
export function isLocalHubHost(rawHost: string): boolean {
  const host = rawHost.trim().toLowerCase().replace(/^\[|\]$/g, '')
  if (!host) return false
  if (host === 'localhost' || host === '::1' || host.endsWith('.local')) return true

  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (!ipv4) return false
  const octets = ipv4.slice(1).map(Number)
  if (octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false
  const [a, b] = octets as [number, number, number, number]

  if (a === 10) return true // 10.0.0.0/8
  if (a === 127) return true // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true // 169.254.0.0/16 (link-local)
  if (a === 172 && b >= 16 && b <= 31) return true // 172.16.0.0/12
  if (a === 192 && b === 168) return true // 192.168.0.0/16
  return false
}

export function isLocalHubUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false
    return isLocalHubHost(parsed.hostname)
  } catch {
    return false
  }
}

export function buildHubChallengeMessage(hubId: string, nonce: string): string {
  return `epe-hub-identity:v1:${hubId}:${nonce}`
}

export function generateChallengeNonce(): string {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  return bytesToHex(bytes)
}

/** Vérification Ed25519 côté client avec `@noble/ed25519` (compatible WebView Android). */
export async function verifyHubChallengeSignature(input: {
  hubId: string
  nonce: string
  publicKeyHex: string
  signatureHex: string
}): Promise<boolean> {
  if (!HEX_64.test(input.publicKeyHex) || !HEX_128.test(input.signatureHex)) return false
  const message = new TextEncoder().encode(buildHubChallengeMessage(input.hubId, input.nonce))
  try {
    return await ed.verifyAsync(
      hexToBytes(input.signatureHex),
      message,
      hexToBytes(input.publicKeyHex),
    )
  } catch {
    return false
  }
}

export type HubChallengeResult =
  | { ok: true; url: string; hubId: string; publicKeyHex: string; fingerprint: string; shortCode: string }
  | { ok: false; reason: string }

/**
 * Défi cryptographique D13 : appelé SANS jeton Bearer avant toute reconnexion.
 * Rejette toute adresse non locale, tout `hubId` ou clé publique divergents,
 * ou toute signature Ed25519 invalide.
 */
export async function challengeHubAtUrl(input: {
  candidateUrl: string
  expectedHubId: string
  expectedPublicKeyHex: string
  fetch: typeof fetch
  nonce?: string
}): Promise<HubChallengeResult> {
  const url = input.candidateUrl.replace(/\/+$/, '')
  if (!isLocalHubUrl(url)) {
    return { ok: false, reason: 'Adresse de hub non locale refusée.' }
  }

  const nonce = input.nonce ?? generateChallengeNonce()
  let response: Response
  try {
    response = await input.fetch(`${url}/api/hub/identity?nonce=${encodeURIComponent(nonce)}`)
  } catch {
    return { ok: false, reason: 'Hub injoignable à cette adresse.' }
  }
  if (!response.ok) {
    return { ok: false, reason: `Réponse d'identité invalide (${response.status}).` }
  }

  const body = (await response.json().catch(() => null)) as {
    hubId?: string
    publicKeyHex?: string
    fingerprint?: string
    shortCode?: string
    nonce?: string
    signatureHex?: string
  } | null

  if (!body || body.hubId !== input.expectedHubId) {
    return { ok: false, reason: 'Identifiant de hub différent.' }
  }
  if (body.publicKeyHex !== input.expectedPublicKeyHex) {
    return { ok: false, reason: 'Clé publique du hub différente (usurpation potentielle).' }
  }
  if (body.nonce !== nonce || !body.signatureHex) {
    return { ok: false, reason: 'Défi nonce manquant ou incohérent.' }
  }

  const valid = await verifyHubChallengeSignature({
    hubId: body.hubId,
    nonce,
    publicKeyHex: body.publicKeyHex,
    signatureHex: body.signatureHex,
  })
  if (!valid) {
    return { ok: false, reason: 'Signature Ed25519 du hub invalide.' }
  }

  return {
    ok: true,
    url,
    hubId: body.hubId,
    publicKeyHex: body.publicKeyHex,
    fingerprint: body.fingerprint ?? '',
    shortCode: body.shortCode ?? '',
  }
}

/**
 * Procédure D14 : écoute les balises UDP pendant ≤ 8 s ; dès qu'un hub annonce
 * `expectedHubId`, vérifie sa signature Ed25519 (D13) avant d'accepter la nouvelle URL.
 */
export async function reconnectHubById(input: {
  expectedHubId: string
  expectedPublicKeyHex: string
  getDiscoveredHubs: () => Promise<DiscoveredHub[]>
  fetch: typeof fetch
  timeoutMs?: number
  pollIntervalMs?: number
}): Promise<string | null> {
  const timeoutMs = input.timeoutMs ?? 8_000
  const pollIntervalMs = input.pollIntervalMs ?? 500
  const deadline = Date.now() + timeoutMs
  const triedUrls = new Set<string>()

  while (Date.now() <= deadline) {
    const hubs = await input.getDiscoveredHubs().catch(() => [] as DiscoveredHub[])
    for (const h of hubs) {
      if (h.hub !== input.expectedHubId) continue
      const candidateUrl = `http://${h.host}:${h.port}`
      if (triedUrls.has(candidateUrl)) continue
      triedUrls.add(candidateUrl)

      const verdict = await challengeHubAtUrl({
        candidateUrl,
        expectedHubId: input.expectedHubId,
        expectedPublicKeyHex: input.expectedPublicKeyHex,
        fetch: input.fetch,
      })
      if (verdict.ok) return verdict.url
    }

    if (Date.now() >= deadline) break
    await new Promise((r) => setTimeout(r, pollIntervalMs))
  }
  return null
}
