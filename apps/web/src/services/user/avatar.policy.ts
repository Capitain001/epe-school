// Règles pures de la photo de profil (testables sans base ni disque).
// Le chemin stocké dans `User.avatarUrl` est relatif, versionné et jamais une URL :
//   schools/<schoolId>/avatars/<userId>-<version>
// Une nouvelle photo = un nouveau chemin : les caches (disque du hub, Cloudinary, clients) ne se périment jamais.

export type AvatarSize = 'full' | 'thumb'
export type AvatarMime = 'image/jpeg' | 'image/webp'

export const AVATAR_SIZES: readonly AvatarSize[] = ['full', 'thumb']
export const AVATAR_MAX_BYTES: Record<AvatarSize, number> = { full: 1_000_000, thumb: 150_000 }

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
const AVATAR_PATH = new RegExp(`^schools/(${UUID})/avatars/(${UUID})-(\\d{10,15})$`)

export function buildAvatarPath(schoolId: string, userId: string, version: number) {
  return `schools/${schoolId}/avatars/${userId}-${version}`
}

/** Décompose un chemin d'avatar ; null s'il ne respecte pas strictement le format (aucune traversée de dossier possible). */
export function parseAvatarPath(path: string) {
  const match = AVATAR_PATH.exec(path)
  return match ? { schoolId: match[1]!, userId: match[2]!, version: Number(match[3]) } : null
}

/** Nom de fichier relatif (disque du hub) d'une variante. */
export function avatarFileName(path: string, size: AvatarSize) {
  return `${path}.${size}`
}

/** Identifiant public Cloudinary d'une variante. */
export function avatarPublicId(path: string, size: AvatarSize) {
  return `${path}_${size}`
}

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  signature.every((byte, i) => bytes[offset + i] === byte)

/** Type réel de l'image d'après ses premiers octets (le type annoncé par le client n'est jamais cru). */
export function detectAvatarMime(bytes: Uint8Array): AvatarMime | null {
  if (bytes.length >= 3 && startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  const isRiff = bytes.length >= 12 && startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) // « RIFF »
  if (isRiff && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp' // « WEBP »
  return null
}

/** Message d'erreur, ou null si la variante est acceptable. */
export function validateAvatarBytes(bytes: Uint8Array, size: AvatarSize) {
  if (bytes.length === 0) return 'Image vide'
  if (bytes.length > AVATAR_MAX_BYTES[size]) return `Image trop lourde (maximum ${Math.round(AVATAR_MAX_BYTES[size] / 1000)} Ko)`
  if (!detectAvatarMime(bytes)) return 'Format non pris en charge (JPEG ou WebP)'
  return null
}
