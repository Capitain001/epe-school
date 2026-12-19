// Stockage de fichiers sur le disque du hub : source de vérité en LAN, lisible hors ligne.
// Une seule racine (STORAGE_DIR) = une seule unité à sauvegarder avec la base. Serveur uniquement.
// Les photos (lib/avatars) et les pièces jointes (modules/document) sont clientes de ce module ;
// le garde anti-traversée de dossier vit ici, à un seul endroit.
import { randomBytes } from 'node:crypto'
import { promises as fs } from 'node:fs'
import path from 'node:path'

/** Racine : STORAGE_DIR, sinon à côté de la base PGlite, sinon .data/storage. */
export function resolveStorageRoot(env: Record<string, string | undefined> = process.env) {
  if (env.STORAGE_DIR) return path.resolve(env.STORAGE_DIR)
  if (env.PGLITE_DATA_DIR) return path.join(path.dirname(path.resolve(env.PGLITE_DATA_DIR)), 'storage')
  return path.join(process.cwd(), '.data', 'storage')
}

const TEMP_SUFFIX = '.tmp'

/** Chemin disque d'une clé relative ; null si la clé sort de la racine (traversée, absolu, octet nul). */
export function resolveStoredPath(key: string, root = resolveStorageRoot()) {
  if (!key || key.includes('\0') || key.includes('\\') || path.isAbsolute(key) || key.split('/').some((part) => part === '..' || part === '')) return null
  const target = path.join(root, key)
  return target.startsWith(root + path.sep) ? target : null
}

/** Écriture atomique : fichier temporaire dans le même dossier, puis renommage. */
export async function writeStoredFile(key: string, bytes: Uint8Array) {
  const target = resolveStoredPath(key)
  if (!target) throw new Error('Clé de fichier invalide')
  await fs.mkdir(path.dirname(target), { recursive: true })
  const temp = `${target}.${randomBytes(6).toString('hex')}${TEMP_SUFFIX}`
  try {
    await fs.writeFile(temp, bytes)
    await fs.rename(temp, target)
  } catch (error) {
    await fs.rm(temp, { force: true })
    throw error
  }
}

export async function readStoredFile(key: string) {
  const target = resolveStoredPath(key)
  if (!target) return null
  return fs.readFile(target).then((buffer) => new Uint8Array(buffer), () => null)
}

export async function removeStoredFile(key: string) {
  const target = resolveStoredPath(key)
  if (target) await fs.rm(target, { force: true })
}

export type StoredFileInfo = { key: string; sizeBytes: number; modifiedAt: Date }

/** Fichiers sous un préfixe (récursif), avec taille et date ; les temporaires d'écritures interrompues sont signalés par `isTemporaryKey`. */
export async function listStoredFiles(prefix = ''): Promise<StoredFileInfo[]> {
  const root = resolveStorageRoot()
  const start = prefix ? resolveStoredPath(prefix.replace(/\/$/, '')) : root
  if (!start) return []
  const found: StoredFileInfo[] = []
  const walk = async (dir: string) => {
    const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => [])
    for (const entry of entries) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) await walk(full)
      else if (entry.isFile()) {
        const stat = await fs.stat(full).catch(() => null)
        if (stat) found.push({ key: path.relative(root, full).split(path.sep).join('/'), sizeBytes: stat.size, modifiedAt: stat.mtime })
      }
    }
  }
  await walk(start)
  return found
}

export async function listStoredFileKeys(prefix = '') {
  return (await listStoredFiles(prefix)).map((file) => file.key)
}

export const isTemporaryKey = (key: string) => key.endsWith(TEMP_SUFFIX)
