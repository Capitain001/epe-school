// Identité de l'appareil annoncée au serveur à la connexion : l'école voit d'où l'on se connecte.
// L'identifiant est généré une fois et conservé sur l'appareil ; il sert à repérer un appareil, pas à le prouver.

export type DeviceKind = 'desktop' | 'mobile' | 'tablet'

export function describePlatform(userAgent: string): { os: string; type: DeviceKind } {
  const os = /windows/i.test(userAgent)
    ? 'Windows'
    : /android/i.test(userAgent)
      ? 'Android'
      : /iphone|ipad|ipod/i.test(userAgent)
        ? 'iOS'
        : /mac os x|macintosh/i.test(userAgent)
          ? 'macOS'
          : /linux|x11/i.test(userAgent)
            ? 'Linux'
            : 'Inconnu'
  const type: DeviceKind = /ipad|tablet/i.test(userAgent) ? 'tablet' : /mobi|iphone|android/i.test(userAgent) ? 'mobile' : 'desktop'
  return { os, type }
}

const KEY = 'epe.deviceId'
let memoryId: string | null = null

function deviceId(): string {
  try {
    const stored = localStorage.getItem(KEY)
    if (stored) return stored
    const created = crypto.randomUUID()
    localStorage.setItem(KEY, created)
    return created
  } catch {
    // Stockage indisponible : identifiant valable le temps de la session seulement.
    return (memoryId ??= crypto.randomUUID())
  }
}

/** En-têtes à joindre à la demande de connexion. `app` : nom de l'application (« École », « Enseignant »). */
export function deviceHeaders(app: string): Record<string, string> {
  const { os, type } = describePlatform(typeof navigator === 'undefined' ? '' : navigator.userAgent)
  return { 'x-device-id': deviceId(), 'x-device-os': os, 'x-device-type': type, 'x-device-app': app }
}
