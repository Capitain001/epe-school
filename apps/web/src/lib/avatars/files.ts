// Stockage des photos sur le disque du hub : source de vérité en LAN, lisible hors ligne.
// Racine : AVATAR_DIR, sinon à côté de la base PGlite, sinon .data/avatars. Importé par du code serveur uniquement.
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { avatarFileName, parseAvatarPath, type AvatarSize } from '../../services/user/avatar.policy.ts'

export function avatarsRoot(env: Record<string, string | undefined> = process.env) {
  if (env.AVATAR_DIR) return path.resolve(env.AVATAR_DIR)
  if (env.PGLITE_DATA_DIR) return path.join(path.dirname(path.resolve(env.PGLITE_DATA_DIR)), 'avatars')
  return path.join(process.cwd(), '.data', 'avatars')
}

/** Chemin disque d'une variante ; null si le chemin d'avatar n'est pas strictement valide. */
function filePath(avatarPath: string, size: AvatarSize) {
  if (!parseAvatarPath(avatarPath)) return null
  const root = avatarsRoot()
  const target = path.join(root, avatarFileName(avatarPath, size))
  return target.startsWith(root + path.sep) ? target : null
}

const pendingMarker = (avatarPath: string) => {
  const target = filePath(avatarPath, 'full')
  return target ? `${target}.cloud-pending` : null
}

export async function writeAvatarFiles(avatarPath: string, files: Record<AvatarSize, Uint8Array>, pendingCloud: boolean) {
  for (const size of ['full', 'thumb'] as const) {
    const target = filePath(avatarPath, size)
    if (!target) throw new Error('Chemin d’avatar invalide')
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.writeFile(target, files[size])
  }
  const marker = pendingMarker(avatarPath)
  if (pendingCloud && marker) await fs.writeFile(marker, '')
}

export async function readAvatarFile(avatarPath: string, size: AvatarSize) {
  const target = filePath(avatarPath, size)
  if (!target) return null
  return fs.readFile(target).then((buffer) => new Uint8Array(buffer), () => null)
}

export async function removeAvatarFiles(avatarPath: string) {
  const targets = [filePath(avatarPath, 'full'), filePath(avatarPath, 'thumb'), pendingMarker(avatarPath)]
  await Promise.all(targets.filter((t): t is string => !!t).map((t) => fs.rm(t, { force: true })))
}

export async function clearPendingCloud(avatarPath: string) {
  const marker = pendingMarker(avatarPath)
  if (marker) await fs.rm(marker, { force: true })
}

/** Chemins d'avatar dont l'envoi vers Cloudinary n'a pas encore abouti. */
export async function listPendingCloud() {
  const root = avatarsRoot()
  const pending: string[] = []
  const schools = await fs.readdir(path.join(root, 'schools')).catch(() => [] as string[])
  for (const school of schools) {
    const dir = path.join(root, 'schools', school, 'avatars')
    for (const name of await fs.readdir(dir).catch(() => [] as string[])) {
      if (!name.endsWith('.full.cloud-pending')) continue
      const avatarPath = `schools/${school}/avatars/${name.slice(0, -'.full.cloud-pending'.length)}`
      if (parseAvatarPath(avatarPath)) pending.push(avatarPath)
    }
  }
  return pending
}
