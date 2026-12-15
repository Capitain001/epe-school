// Identification d'un appareil à partir des en-têtes de la connexion (testable sans base de données).
import { createHash } from 'node:crypto'

export type DeviceKind = 'DESKTOP' | 'MOBILE' | 'TABLET' | 'UNKNOWN'

export type DeviceInfo = {
  deviceId: string
  deviceType: DeviceKind
  os: string | null
  browser: string | null
  app: string | null
}

type HeaderReader = { get(name: string): string | null }

const SAFE = /[^\w .:\-+()/]/g
const clean = (value: string | null | undefined, max: number) => {
  const trimmed = (value ?? '').replace(SAFE, '').trim().slice(0, max)
  return trimmed || null
}

export function parseOs(userAgent: string | null) {
  if (!userAgent) return null
  if (/windows/i.test(userAgent)) return 'Windows'
  if (/android/i.test(userAgent)) return 'Android'
  if (/iphone|ipad|ipod/i.test(userAgent)) return 'iOS'
  if (/mac os x|macintosh/i.test(userAgent)) return 'macOS'
  if (/linux|x11/i.test(userAgent)) return 'Linux'
  return null
}

export function parseBrowser(userAgent: string | null) {
  if (!userAgent) return null
  if (/tauri/i.test(userAgent)) return 'Application'
  if (/edg\//i.test(userAgent)) return 'Edge'
  if (/firefox\//i.test(userAgent)) return 'Firefox'
  if (/chrome\//i.test(userAgent)) return 'Chrome'
  if (/safari\//i.test(userAgent)) return 'Safari'
  return null
}

export function parseDeviceKind(userAgent: string | null): DeviceKind {
  if (!userAgent) return 'UNKNOWN'
  if (/ipad|tablet/i.test(userAgent)) return 'TABLET'
  if (/mobi|iphone|android/i.test(userAgent)) return 'MOBILE'
  return 'DESKTOP'
}

const KINDS: readonly DeviceKind[] = ['DESKTOP', 'MOBILE', 'TABLET', 'UNKNOWN']

/**
 * Les clients de l'école annoncent `x-device-id` (persistant sur l'appareil), `x-device-os`, `x-device-type`
 * et `x-device-app`. Ces valeurs viennent du client : elles servent à repérer les appareils, pas à prouver
 * quoi que ce soit. Sans identifiant, l'appareil est déduit de l'agent utilisateur.
 */
export function readDeviceInfo(headers: HeaderReader, userAgent: string | null): DeviceInfo {
  const announced = clean(headers.get('x-device-id'), 64)
  const fallback = `ua-${createHash('sha256').update(userAgent ?? 'unknown').digest('hex').slice(0, 16)}`
  const kind = (headers.get('x-device-type') ?? '').toUpperCase() as DeviceKind
  return {
    deviceId: announced ?? fallback,
    deviceType: KINDS.includes(kind) ? kind : parseDeviceKind(userAgent),
    os: clean(headers.get('x-device-os'), 40) ?? parseOs(userAgent),
    browser: parseBrowser(userAgent),
    app: clean(headers.get('x-device-app'), 40),
  }
}
