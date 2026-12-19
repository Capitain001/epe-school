// Règles pures de la photo (testables sans navigateur) : recadrage, tailles d'encodage, adresses.

/** Côté en pixels et qualité JPEG de chaque variante envoyée au hub (carrés ; limites de poids côté serveur). */
export const AVATAR_ENCODING = {
  full: { side: 480, quality: 0.85 },
  thumb: { side: 96, quality: 0.8 },
} as const

export type AvatarVariant = keyof typeof AVATAR_ENCODING

/** Plus grand carré centré dans une image de `width` × `height` (origine et côté, en pixels source). */
export function cropSquare(width: number, height: number) {
  const side = Math.min(width, height)
  return { x: Math.round((width - side) / 2), y: Math.round((height - side) / 2), side }
}

/** Adresse de lecture d'une photo sur le hub. Le chemin est versionné : l'adresse change avec la photo. */
export function avatarRequestUrl(hubUrl: string, path: string, variant: AvatarVariant) {
  return `${hubUrl.replace(/\/+$/, '')}/api/avatars/${path}?size=${variant}`
}

/** Clé de cache locale : indépendante du hub (même photo, même clé, quelle que soit l'adresse du hub). */
export function avatarCacheKey(path: string, variant: AvatarVariant) {
  return `https://avatars.epe.local/${path}?size=${variant}`
}
