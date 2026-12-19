// Orchestration disque ↔ Cloudinary. Le disque du hub fait foi ; Cloudinary est la copie en ligne.
import { avatarPublicId, detectAvatarMime, parseAvatarPath, AVATAR_SIZES } from '../../services/user/avatar.policy.ts'
import { cloudinaryConfig, destroyOnCloudinary, downloadFromCloudinary, uploadToCloudinary } from './cloudinary.ts'
import { clearPendingCloud, listPendingCloud, readAvatarFile, writeAvatarFiles } from './files.ts'

export const isCloudMirrorEnabled = () => cloudinaryConfig() !== null

/** Envoie les deux variantes ; en cas d'échec le marqueur `.cloud-pending` reste et `flushPendingMirrors` réessaiera. */
export async function mirrorAvatar(avatarPath: string) {
  const cfg = cloudinaryConfig()
  if (!cfg) return
  let complete = true
  for (const size of AVATAR_SIZES) {
    const bytes = await readAvatarFile(avatarPath, size)
    const mime = bytes && detectAvatarMime(bytes)
    if (!bytes || !mime) continue
    complete = (await uploadToCloudinary(cfg, avatarPublicId(avatarPath, size), bytes, mime)) && complete
  }
  if (complete) await clearPendingCloud(avatarPath)
}

/** Réessaie les envois en attente (appelé à chaque nouvelle photo ; hors ligne, ils restent en attente). */
export async function flushPendingMirrors() {
  if (!cloudinaryConfig()) return
  for (const avatarPath of await listPendingCloud()) await mirrorAvatar(avatarPath)
}

export async function removeFromCloud(avatarPath: string) {
  const cfg = cloudinaryConfig()
  if (!cfg) return
  for (const size of AVATAR_SIZES) await destroyOnCloudinary(cfg, avatarPublicId(avatarPath, size))
}

/** Fichier absent du disque (hub réinstallé) : récupère la copie Cloudinary et la remet en cache local. */
export async function restoreFromCloud(avatarPath: string, size: 'full' | 'thumb') {
  const cfg = cloudinaryConfig()
  if (!cfg || !parseAvatarPath(avatarPath)) return null
  const bytes = await downloadFromCloudinary(cfg, avatarPublicId(avatarPath, size))
  if (!bytes || !detectAvatarMime(bytes)) return null
  const other = size === 'full' ? 'thumb' : 'full'
  const counterpart = (await readAvatarFile(avatarPath, other)) ?? (await downloadFromCloudinary(cfg, avatarPublicId(avatarPath, other)))
  if (counterpart && detectAvatarMime(counterpart)) {
    await writeAvatarFiles(avatarPath, { [size]: bytes, [other]: counterpart } as Record<'full' | 'thumb', Uint8Array>, false)
  }
  return bytes
}
