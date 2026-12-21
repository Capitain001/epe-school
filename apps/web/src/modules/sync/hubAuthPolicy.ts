// Règles pures d'authentification hub ↔ cloud (T1d-suite, §4).
// Signature Ed25519 (clé du hub de T1c), fenêtre horaire ±5 min, validation `EPE_CLOUD_URL` et codes d'enrôlement jetables.
import { createHash, createPrivateKey, createPublicKey, randomBytes, sign, timingSafeEqual, verify } from 'node:crypto'

export const HUB_REPLICATE_PROTOCOL_PREFIX = 'epe-hub-replicate:v1'
export const HUB_ENROLL_PROTOCOL_PREFIX = 'epe-hub-enroll:v1'
export const HUB_AUTH_MAX_SKEW_MS = 5 * 60 * 1_000 // ±5 min
export const HUB_ENROLLMENT_CODE_TTL_MS = 15 * 60 * 1_000 // 15 min

// En-tête SPKI DER fixe pour une clé publique Ed25519 brute de 32 octets (RFC 8410).
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex')
const HEX_64 = /^[0-9a-f]{64}$/i
const HEX_128 = /^[0-9a-f]{128}$/i

const isLocalHost = (hostname: string) => hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'

/**
 * Valide `EPE_CLOUD_URL` (§4.3) : `https:` obligatoire (`http:` toléré uniquement sur localhost),
 * sans identifiants, requête ni fragment. Rend l'URL normalisée sans slash final, ou `null`.
 */
export function parseCloudUrl(raw: string | undefined): string | null {
  if (!raw) return null
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    return null
  }
  if (url.username || url.password || url.search || url.hash) return null
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocalHost(url.hostname))) return null
  return url.href.replace(/\/+$/, '')
}

export function sha256Hex(payload: string | Uint8Array): string {
  return createHash('sha256').update(payload).digest('hex')
}

export function buildHubReplicateMessage(input: {
  hubId: string
  schoolId: string
  timestampMs: number
  bodySha256: string
}): string {
  return `${HUB_REPLICATE_PROTOCOL_PREFIX}:${input.hubId}:${input.schoolId}:${input.timestampMs}:${input.bodySha256}`
}

export function buildHubEnrollMessage(input: {
  hubId: string
  codeHash: string
  timestampMs: number
}): string {
  return `${HUB_ENROLL_PROTOCOL_PREFIX}:${input.hubId}:${input.codeHash}:${input.timestampMs}`
}

export function signHubReplicateRequest(input: {
  hubId: string
  schoolId: string
  timestampMs: number
  body: string | Uint8Array
  privateKeyPem: string
}): {
  'x-hub-id': string
  'x-hub-timestamp': string
  'x-hub-signature': string
} {
  const message = buildHubReplicateMessage({
    hubId: input.hubId,
    schoolId: input.schoolId,
    timestampMs: input.timestampMs,
    bodySha256: sha256Hex(input.body),
  })
  const key = createPrivateKey(input.privateKeyPem)
  const signatureHex = sign(null, Buffer.from(message, 'utf8'), key).toString('hex')
  return {
    'x-hub-id': input.hubId,
    'x-hub-timestamp': String(input.timestampMs),
    'x-hub-signature': signatureHex,
  }
}

export function verifyEd25519HexSignature(message: string, signatureHex: string, publicKeyHex: string): boolean {
  if (!HEX_64.test(publicKeyHex) || !HEX_128.test(signatureHex)) return false
  try {
    const spki = Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(publicKeyHex, 'hex')])
    const pubKey = createPublicKey({ key: spki, format: 'der', type: 'spki' })
    return verify(null, Buffer.from(message, 'utf8'), pubKey, Buffer.from(signatureHex, 'hex'))
  } catch {
    return false
  }
}

export type HubAuthVerifyResult =
  | { ok: true; timestampMs: number }
  | { ok: false; reason: 'MISSING_HEADERS' | 'INVALID_TIMESTAMP' | 'TIMESTAMP_SKEW' | 'INVALID_SIGNATURE' }

export function verifyHubReplicateRequest(input: {
  hubId: string | null
  schoolId: string
  timestampRaw: string | null
  signatureHex: string | null
  body: string | Uint8Array
  publicKeyHex: string
  nowMs?: number
}): HubAuthVerifyResult {
  if (!input.hubId || !input.timestampRaw || !input.signatureHex) {
    return { ok: false, reason: 'MISSING_HEADERS' }
  }
  const timestampMs = Number(input.timestampRaw)
  if (!Number.isSafeInteger(timestampMs) || timestampMs <= 0) {
    return { ok: false, reason: 'INVALID_TIMESTAMP' }
  }
  const nowMs = input.nowMs ?? Date.now()
  if (Math.abs(nowMs - timestampMs) > HUB_AUTH_MAX_SKEW_MS) {
    return { ok: false, reason: 'TIMESTAMP_SKEW' }
  }
  const message = buildHubReplicateMessage({
    hubId: input.hubId,
    schoolId: input.schoolId,
    timestampMs,
    bodySha256: sha256Hex(input.body),
  })
  if (!verifyEd25519HexSignature(message, input.signatureHex, input.publicKeyHex)) {
    return { ok: false, reason: 'INVALID_SIGNATURE' }
  }
  return { ok: true, timestampMs }
}

// ─── Codes d'enrôlement jetables (§4.2) ──────────────────────────────────────

// Alphabet sans caractères ambigus (0/O, 1/I) : 32 symboles uniques ⇒ 5 bits par caractère, 16 chars = 80 bits.
const ENROLL_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

export function generateEnrollmentCode(): string {
  const bytes = randomBytes(16)
  let raw = ''
  for (let i = 0; i < 16; i += 1) {
    raw += ENROLL_ALPHABET[bytes[i]! & 31]!
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`
}

export function normalizeEnrollmentCode(raw: string): string {
  return raw.replace(/[\s-]+/g, '').toUpperCase()
}

export function hashEnrollmentCode(raw: string): string {
  return sha256Hex(normalizeEnrollmentCode(raw))
}

export type EnrollmentCodeCheckResult =
  | { ok: true }
  | { ok: false; reason: 'INVALID_CODE' | 'EXPIRED' | 'ALREADY_USED' }

export function checkEnrollmentCodeRecord(
  record: { codeHash: string; expiresAt: Date; usedAt: Date | null } | null,
  rawCode: string,
  now: Date = new Date(),
): EnrollmentCodeCheckResult {
  const normalized = normalizeEnrollmentCode(rawCode)
  if (!record || normalized.length < 8) return { ok: false, reason: 'INVALID_CODE' }

  const candidate = Buffer.from(hashEnrollmentCode(normalized), 'hex')
  const expected = Buffer.from(record.codeHash, 'hex')
  if (candidate.length !== expected.length || !timingSafeEqual(candidate, expected)) {
    return { ok: false, reason: 'INVALID_CODE' }
  }
  if (record.usedAt !== null) return { ok: false, reason: 'ALREADY_USED' }
  if (now.getTime() > record.expiresAt.getTime()) return { ok: false, reason: 'EXPIRED' }
  return { ok: true }
}
