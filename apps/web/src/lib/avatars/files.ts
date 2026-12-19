// Photos sur le disque du hub : client de lib/storage/storedFiles.ts (racine unique STORAGE_DIR).
// Importé par du code serveur uniquement.
import { avatarFileName, parseAvatarPath, type AvatarSize } from '../../services/user/avatar.policy.ts'
import { listStoredFiles, readStoredFile, removeStoredFile, writeStoredFile } from '../storage/storedFiles.ts'

/** Clé de stockage d'une variante ; null si le chemin d'avatar n'est pas strictement valide. */
function variantKey(avatarPath: string, size: AvatarSize) {
  return parseAvatarPath(avatarPath) ? avatarFileName(avatarPath, size) : null
}

const pendingMarker = (avatarPath: string) => {
  const key = variantKey(avatarPath, 'full')
  return key ? `${key}.cloud-pending` : null
}

export async function writeAvatarFiles(avatarPath: string, files: Record<AvatarSize, Uint8Array>, pendingCloud: boolean) {
  for (const size of ['full', 'thumb'] as const) {
    const key = variantKey(avatarPath, size)
    if (!key) throw new Error('Chemin d’avatar invalide')
    await writeStoredFile(key, files[size])
  }
  const marker = pendingMarker(avatarPath)
  if (pendingCloud && marker) await writeStoredFile(marker, new Uint8Array(0))
}

export async function readAvatarFile(avatarPath: string, size: AvatarSize) {
  const key = variantKey(avatarPath, size)
  return key ? readStoredFile(key) : null
}

export async function removeAvatarFiles(avatarPath: string) {
  const keys = [variantKey(avatarPath, 'full'), variantKey(avatarPath, 'thumb'), pendingMarker(avatarPath)]
  await Promise.all(keys.filter((k): k is string => !!k).map(removeStoredFile))
}

export async function clearPendingCloud(avatarPath: string) {
  const marker = pendingMarker(avatarPath)
  if (marker) await removeStoredFile(marker)
}

/** Chemins d'avatar dont l'envoi vers Cloudinary n'a pas encore abouti. */
export async function listPendingCloud() {
  const pending: string[] = []
  for (const { key } of await listStoredFiles('schools')) {
    if (!key.endsWith('.full.cloud-pending')) continue
    const avatarPath = key.slice(0, -'.full.cloud-pending'.length)
    if (parseAvatarPath(avatarPath)) pending.push(avatarPath)
  }
  return pending
}
