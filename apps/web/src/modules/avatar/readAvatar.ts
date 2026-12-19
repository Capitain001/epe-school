import 'server-only'
import { detectAvatarMime, parseAvatarPath, type AvatarSize } from '@/services/user/avatar.policy'
import { readAvatarFile } from '@/lib/avatars/files'
import { restoreFromCloud } from '@/lib/avatars/mirror'

/**
 * Photo d'une personne de l'école : disque du hub d'abord, copie Cloudinary ensuite (fichier perdu, hub réinstallé).
 * Null si le chemin est invalide, appartient à une autre école ou si la photo est introuvable.
 */
export async function readAvatar(schoolId: string, avatarPath: string, size: AvatarSize) {
  const parsed = parseAvatarPath(avatarPath)
  if (!parsed || parsed.schoolId !== schoolId) return null

  const bytes = (await readAvatarFile(avatarPath, size)) ?? (await restoreFromCloud(avatarPath, size))
  const mime = bytes && detectAvatarMime(bytes)
  return bytes && mime ? { bytes, mime } : null
}
