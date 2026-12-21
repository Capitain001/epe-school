// Signature AWS SigV4 pour les requêtes S3 (fonctions pures, sans SDK ni accès réseau).
// Compatible S3, Cloudflare R2, MinIO. Utilisée par `s3.ts` (T2b : copie cloud privée des pièces jointes).
import { createHash, createHmac } from 'node:crypto'

export const EMPTY_PAYLOAD_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'

export type SigV4Input = {
  method: 'GET' | 'PUT' | 'HEAD' | 'DELETE'
  url: URL
  /** Empreinte SHA-256 hexadécimale du corps (EMPTY_PAYLOAD_SHA256 sans corps). */
  payloadSha256: string
  accessKeyId: string
  secretAccessKey: string
  region: string
  /** En-têtes supplémentaires à signer (ex. content-type, range). Noms insensibles à la casse. */
  headers?: Record<string, string>
  now?: Date
}

const hmac = (key: Buffer | string, data: string) => createHmac('sha256', key).update(data, 'utf8').digest()
const sha256Hex = (data: string) => createHash('sha256').update(data, 'utf8').digest('hex')

/** Encodage RFC 3986 strict (S3 : pas de double encodage ; `/` conservé entre segments). */
export function encodeS3Path(pathname: string) {
  return pathname
    .split('/')
    .map((segment) => encodeURIComponent(decodeURIComponent(segment)).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`))
    .join('/')
}

export const toAmzDate = (date: Date) => date.toISOString().replace(/[:-]|\.\d{3}/g, '')

/** Rend les en-têtes complets à envoyer (dont `authorization`, `x-amz-date`, `x-amz-content-sha256`, `host`). */
export function signS3Request(input: SigV4Input): Record<string, string> {
  const amzDate = toAmzDate(input.now ?? new Date())
  const dateStamp = amzDate.slice(0, 8)

  const lower: Record<string, string> = {}
  for (const [name, value] of Object.entries(input.headers ?? {})) lower[name.toLowerCase()] = value.trim().replace(/\s+/g, ' ')
  lower.host = input.url.host
  lower['x-amz-content-sha256'] = input.payloadSha256
  lower['x-amz-date'] = amzDate

  const names = Object.keys(lower).sort()
  const canonicalHeaders = names.map((name) => `${name}:${lower[name]}\n`).join('')
  const signedHeaders = names.join(';')

  const canonicalQuery = [...input.url.searchParams.entries()]
    .map(([k, v]) => [encodeURIComponent(k), encodeURIComponent(v)] as const)
    .sort((a, b) => (a[0] === b[0] ? (a[1] < b[1] ? -1 : 1) : a[0] < b[0] ? -1 : 1))
    .map(([k, v]) => `${k}=${v}`)
    .join('&')

  const canonicalRequest = [input.method, encodeS3Path(input.url.pathname), canonicalQuery, canonicalHeaders, signedHeaders, input.payloadSha256].join('\n')
  const scope = `${dateStamp}/${input.region}/s3/aws4_request`
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n')

  const signingKey = hmac(hmac(hmac(hmac(`AWS4${input.secretAccessKey}`, dateStamp), input.region), 's3'), 'aws4_request')
  const signature = createHmac('sha256', signingKey).update(stringToSign, 'utf8').digest('hex')

  return {
    ...lower,
    authorization: `AWS4-HMAC-SHA256 Credential=${input.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  }
}
