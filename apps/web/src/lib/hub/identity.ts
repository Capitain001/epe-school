import 'server-only'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

export interface HubKeyMaterial {
  hubId: string
  privateKey: crypto.KeyObject
  publicKeyHex: string
  fingerprint: string
  shortCode: string
}

let cached: HubKeyMaterial | null = null

function resolveKeyPath(): string {
  const fromEnv = process.env.EPE_HUB_KEY_PATH?.trim()
  if (fromEnv) return fromEnv
  const pgliteDir = process.env.PGLITE_DATA_DIR?.trim()
  if (pgliteDir) return path.join(path.dirname(pgliteDir), 'hub-key.pem')
  return path.join(process.cwd(), '.hub-key.pem')
}

function loadOrCreatePrivateKey(filePath: string): crypto.KeyObject {
  if (fs.existsSync(filePath)) {
    const pem = fs.readFileSync(filePath, 'utf8')
    return crypto.createPrivateKey(pem)
  }

  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  const { privateKey } = crypto.generateKeyPairSync('ed25519')
  const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
  fs.writeFileSync(filePath, pem, { encoding: 'utf8', mode: 0o600 })
  return privateKey
}

/**
 * Empreinte courte lisible par un humain (16 caractères hex regroupés par 4),
 * affichée avec le QR d'appairage (D13).
 */
export function formatShortFingerprint(fingerprintHex: string): string {
  const upper = fingerprintHex.slice(0, 16).toUpperCase()
  return `${upper.slice(0, 4)}-${upper.slice(4, 8)}-${upper.slice(8, 12)}-${upper.slice(12, 16)}`
}

export function buildHubChallengeMessage(hubId: string, nonce: string): string {
  return `epe-hub-identity:v1:${hubId}:${nonce}`
}

export function getHubIdentity(): HubKeyMaterial {
  if (cached) return cached

  const keyPath = resolveKeyPath()
  const privateKey = loadOrCreatePrivateKey(keyPath)
  const publicKey = crypto.createPublicKey(privateKey)
  // SPKI DER pour Ed25519 = 12 octets d'en-tête + 32 octets de clé publique brute.
  const spki = publicKey.export({ type: 'spki', format: 'der' })
  const rawPub = spki.subarray(spki.length - 32)
  const publicKeyHex = rawPub.toString('hex')
  const fingerprint = crypto.createHash('sha256').update(rawPub).digest('hex')
  const hubId = process.env.EPE_HUB_ID?.trim() || `dev-${fingerprint.slice(0, 12)}`

  cached = {
    hubId,
    privateKey,
    publicKeyHex,
    fingerprint,
    shortCode: formatShortFingerprint(fingerprint),
  }
  return cached
}

export function signHubNonce(nonce: string): {
  hubId: string
  publicKeyHex: string
  fingerprint: string
  shortCode: string
  nonce: string
  signatureHex: string
} {
  const identity = getHubIdentity()
  const message = buildHubChallengeMessage(identity.hubId, nonce)
  const sig = crypto.sign(null, Buffer.from(message, 'utf8'), identity.privateKey)
  return {
    hubId: identity.hubId,
    publicKeyHex: identity.publicKeyHex,
    fingerprint: identity.fingerprint,
    shortCode: identity.shortCode,
    nonce,
    signatureHex: sig.toString('hex'),
  }
}
