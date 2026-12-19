// Miroir Cloudinary des photos (API REST signée, sans dépendance). Facultatif : sans variables d'environnement,
// le hub garde seul les fichiers. Importé par du code serveur uniquement.
import { createHash } from 'node:crypto'

export type CloudinaryConfig = { cloudName: string; apiKey: string; apiSecret: string }

export function cloudinaryConfig(env: Record<string, string | undefined> = process.env): CloudinaryConfig | null {
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = env
  return cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : null
}

/** Signature Cloudinary : paramètres triés `k=v` joints par `&`, secret ajouté, SHA-1 hexadécimal. */
export function signCloudinaryParams(params: Record<string, string | number | boolean>, apiSecret: string) {
  const payload = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&')
  return createHash('sha1').update(payload + apiSecret).digest('hex')
}

const apiUrl = (cfg: CloudinaryConfig, action: string) => `https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/${action}`

/** Envoi (remplace l'existant) ; false si le réseau ou Cloudinary refuse : l'appelant réessaiera plus tard. */
export async function uploadToCloudinary(cfg: CloudinaryConfig, publicId: string, bytes: Uint8Array, mime: string) {
  try {
    const signed = { overwrite: true, public_id: publicId, timestamp: Math.floor(Date.now() / 1000) }
    const form = new FormData()
    form.set('file', new Blob([new Uint8Array(bytes)], { type: mime }), 'avatar')
    form.set('api_key', cfg.apiKey)
    form.set('signature', signCloudinaryParams(signed, cfg.apiSecret))
    for (const [key, value] of Object.entries(signed)) form.set(key, String(value))
    const response = await fetch(apiUrl(cfg, 'upload'), { method: 'POST', body: form })
    return response.ok
  } catch {
    return false
  }
}

export async function destroyOnCloudinary(cfg: CloudinaryConfig, publicId: string) {
  try {
    const signed = { invalidate: true, public_id: publicId, timestamp: Math.floor(Date.now() / 1000) }
    const form = new FormData()
    form.set('api_key', cfg.apiKey)
    form.set('signature', signCloudinaryParams(signed, cfg.apiSecret))
    for (const [key, value] of Object.entries(signed)) form.set(key, String(value))
    return (await fetch(apiUrl(cfg, 'destroy'), { method: 'POST', body: form })).ok
  } catch {
    return false
  }
}

/** Lecture de l'original (réinstallation d'un hub, fichier local perdu) ; null si absent ou injoignable. */
export async function downloadFromCloudinary(cfg: CloudinaryConfig, publicId: string) {
  try {
    const response = await fetch(`https://res.cloudinary.com/${cfg.cloudName}/image/upload/${publicId}`)
    return response.ok ? new Uint8Array(await response.arrayBuffer()) : null
  } catch {
    return null
  }
}
