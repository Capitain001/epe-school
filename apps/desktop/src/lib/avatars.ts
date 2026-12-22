import { useEffect, useState } from 'react'
import { NetworkError } from '@epe/rpc'
import { LOCAL_SCHOOL_HEADER } from '@epe/types'
import { httpFetch } from '@epe/client/http'
import { ActionRefused } from './useApiData'
import { AVATAR_ENCODING, avatarCacheKey, avatarRequestUrl, cropSquare, type AvatarVariant } from './avatarRules'

/** Connexion au hub pour les photos : posée par `createApi` à chaque ouverture de session. */
type AvatarConfig = { hubUrl: string; getToken: () => string | null; getLocalSchoolId: () => string | null; onExpired: () => void }
let config: AvatarConfig | null = null

export function configureAvatars(next: AvatarConfig | null) {
  if (config?.hubUrl !== next?.hubUrl) memory.clear()
  config = next
}

const authHeaders = (cfg: AvatarConfig) => {
  const headers: Record<string, string> = {}
  const token = cfg.getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  const schoolId = cfg.getLocalSchoolId()
  if (schoolId) headers[LOCAL_SCHOOL_HEADER] = schoolId
  return headers
}

/* ───────────── Lecture : mémoire (liste), puis cache disque du webview (survit aux redémarrages) ───────────── */

const CACHE_NAME = 'epe-avatars'
const memory = new Map<string, Promise<string | null>>()

async function readCache(key: string) {
  try {
    return await (await caches.open(CACHE_NAME)).match(key)
  } catch {
    return undefined
  }
}

async function fetchAvatar(path: string, variant: AvatarVariant): Promise<string | null> {
  const key = avatarCacheKey(path, variant)
  let response = await readCache(key)
  if (!response) {
    if (!config) return null
    try {
      response = await httpFetch(avatarRequestUrl(config.hubUrl, path, variant), { headers: authHeaders(config) })
    } catch {
      return null
    }
    if (response.status === 401) config.onExpired()
    if (!response.ok) return null
    // Les chemins sont versionnés : l'entrée ne se périme jamais, elle est simplement remplacée par un autre chemin.
    caches.open(CACHE_NAME).then((cache) => cache.put(key, response!.clone())).catch(() => undefined)
  }
  return URL.createObjectURL(await response.blob())
}

/** URL affichable d'une photo (objet local), ou null si absente, hors ligne ou pas encore chargée. */
export function loadAvatar(path: string, variant: AvatarVariant) {
  const key = avatarCacheKey(path, variant)
  let pending = memory.get(key)
  if (!pending) {
    pending = fetchAvatar(path, variant).then((url) => {
      if (!url) memory.delete(key) // un échec n'est pas retenu : le prochain affichage réessaie
      return url
    })
    memory.set(key, pending)
  }
  return pending
}

export function useAvatarSrc(path: string | null | undefined, variant: AvatarVariant) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    let cancelled = false
    setSrc(null)
    if (path) loadAvatar(path, variant).then((url) => !cancelled && setSrc(url))
    return () => {
      cancelled = true
    }
  }, [path, variant])
  return src
}

/* ───────────── Écriture : recadrage carré dans le client, envoi des deux variantes au hub ───────────── */

async function encodeSquare(bitmap: ImageBitmap, variant: AvatarVariant) {
  const { side, quality } = AVATAR_ENCODING[variant]
  const crop = cropSquare(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = side
  canvas.height = side
  const context = canvas.getContext('2d')
  if (!context) throw new ActionRefused('Image illisible.')
  context.fillStyle = '#ffffff' // le JPEG n'a pas de transparence
  context.fillRect(0, 0, side, side)
  context.drawImage(bitmap, crop.x, crop.y, crop.side, crop.side, 0, 0, side, side)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
  if (!blob) throw new ActionRefused('Image illisible.')
  return blob
}

async function readImage(file: File) {
  try {
    return await createImageBitmap(file)
  } catch {
    throw new ActionRefused('Image illisible : choisissez un fichier JPEG, PNG ou WebP.')
  }
}

async function callHub(studentId: string, method: 'POST' | 'DELETE', body?: FormData) {
  if (!config) throw new NetworkError()
  let response: Response
  try {
    response = await httpFetch(`${config.hubUrl.replace(/\/+$/, '')}/api/students/${encodeURIComponent(studentId)}/photo`, {
      method,
      headers: authHeaders(config),
      body,
    })
  } catch {
    throw new NetworkError()
  }
  if (response.status === 401) config.onExpired()
  const result = (await response.json().catch(() => null)) as { data?: { avatarUrl: string | null }; error?: string } | null
  if (!response.ok || !result?.data) throw new ActionRefused(result?.error ?? 'La photo n’a pas pu être enregistrée.')
  return result.data.avatarUrl
}

/** Recadre en carré, produit la photo et sa miniature, les envoie. Renvoie le nouveau chemin. */
export async function uploadStudentPhoto(studentId: string, file: File) {
  const bitmap = await readImage(file)
  try {
    const body = new FormData()
    body.set('full', await encodeSquare(bitmap, 'full'), 'full.jpg')
    body.set('thumb', await encodeSquare(bitmap, 'thumb'), 'thumb.jpg')
    return await callHub(studentId, 'POST', body)
  } finally {
    bitmap.close()
  }
}

export async function removeStudentPhoto(studentId: string) {
  await callHub(studentId, 'DELETE')
}

/* ───────────── Accès générique au hub (même session, mêmes en-têtes) : pièces jointes (lib/documents.ts) ───────────── */

export function currentHubUrl() {
  return config?.hubUrl ?? null
}

/** Requête HTTP vers le hub avec la session courante ; `NetworkError` si injoignable, session expirée signalée sur 401. */
export async function hubFetch(
  url: string,
  init: { method?: string; body?: FormData | string; headers?: Record<string, string> } = {},
) {
  if (!config) throw new NetworkError()
  let response: Response
  try {
    response = await httpFetch(url, { ...init, headers: { ...init.headers, ...authHeaders(config) } })
  } catch {
    throw new NetworkError()
  }
  if (response.status === 401) config.onExpired()
  return response
}
