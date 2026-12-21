// Client S3 privé minimal (PUT / GET / HEAD / DELETE) : requêtes signées SigV4, sans SDK.
// Facultatif : sans variables d'environnement, le hub garde seul les fichiers. Serveur uniquement.
import { createHash } from 'node:crypto'
import { signS3Request } from './sigv4.ts'

export type S3Config = {
  endpoint: string
  bucket: string
  region: string
  accessKeyId: string
  secretAccessKey: string
  /** Adressage `endpoint/bucket/clé` (défaut, requis par MinIO) ; faux = `bucket.endpoint/clé`. */
  pathStyle: boolean
}

// Délais : le hub et `readDocumentFile` ne doivent jamais attendre indéfiniment si Internet tombe.
export const S3_QUICK_TIMEOUT_MS = 10_000 // HEAD, DELETE
export const S3_TRANSFER_TIMEOUT_MS = 30_000 // PUT, GET (10 Mo maximum)

const BUCKET_NAME = /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/
const isLocalHost = (hostname: string) => hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'

/** URL du stockage : https (http toléré seulement en local, pour MinIO), sans identifiants, requête ni fragment ; null sinon. */
export function parseS3Endpoint(raw: string) {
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

/** Identifiants au niveau du déploiement (pas par école en v1, donc indépendant de T5). null = copie cloud désactivée. */
export function s3Config(env: Record<string, string | undefined> = process.env): S3Config | null {
  const { S3_ENDPOINT, S3_BUCKET: bucket, S3_ACCESS_KEY_ID: accessKeyId, S3_SECRET_ACCESS_KEY: secretAccessKey } = env
  if (!S3_ENDPOINT || !bucket || !accessKeyId || !secretAccessKey) return null
  const endpoint = parseS3Endpoint(S3_ENDPOINT)
  if (!endpoint || !BUCKET_NAME.test(bucket)) return null
  return { endpoint, bucket, region: env.S3_REGION || 'auto', accessKeyId, secretAccessKey, pathStyle: env.S3_PATH_STYLE !== 'false' }
}

export function s3ObjectUrl(cfg: S3Config, key: string) {
  const base = new URL(cfg.endpoint)
  if (cfg.pathStyle) base.pathname = `${base.pathname.replace(/\/$/, '')}/${cfg.bucket}/${key}`
  else {
    base.hostname = `${cfg.bucket}.${base.hostname}`
    base.pathname = `${base.pathname.replace(/\/$/, '')}/${key}`
  }
  return base
}

const sha256Hex = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

async function send(cfg: S3Config, method: 'GET' | 'PUT' | 'HEAD' | 'DELETE', key: string, body?: Uint8Array, headers: Record<string, string> = {}) {
  const timeoutMs = method === 'PUT' || method === 'GET' ? S3_TRANSFER_TIMEOUT_MS : S3_QUICK_TIMEOUT_MS
  const url = s3ObjectUrl(cfg, key)
  const signed = signS3Request({
    method,
    url,
    payloadSha256: sha256Hex(body ?? new Uint8Array()),
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
    region: cfg.region,
    headers,
  })
  const { host: _host, ...sent } = signed // `host` est posé par fetch
  return fetch(url, { method, headers: sent, body: body ? new Blob([new Uint8Array(body)]) : undefined, signal: AbortSignal.timeout(timeoutMs) })
}

/** `PUT` idempotent (clé = empreinte du contenu) ; false si le réseau ou le stockage refuse : l'appelant réessaiera. */
export async function putS3Object(cfg: S3Config, key: string, bytes: Uint8Array, mimeType: string) {
  try {
    return (await send(cfg, 'PUT', key, bytes, { 'content-type': mimeType })).ok
  } catch {
    return false
  }
}

/** true / false, ou null si le stockage est injoignable (différent d'« absent »). */
export async function headS3Object(cfg: S3Config, key: string) {
  try {
    const response = await send(cfg, 'HEAD', key)
    if (response.ok) return true
    return response.status === 404 ? false : null
  } catch {
    return null
  }
}

export async function getS3Object(cfg: S3Config, key: string) {
  try {
    const response = await send(cfg, 'GET', key)
    return response.ok ? new Uint8Array(await response.arrayBuffer()) : null
  } catch {
    return null
  }
}

export async function deleteS3Object(cfg: S3Config, key: string) {
  try {
    const response = await send(cfg, 'DELETE', key)
    return response.ok || response.status === 404
  } catch {
    return false
  }
}
