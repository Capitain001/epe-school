// scripts/generate/utils/services.ts
// Localisation des services : argument CLI → dossier, dossier → id canonique, découverte.
// Un service de src/services/ s'identifie par son chemin relatif à cette racine ("academic-year").
// Un argument commençant par "src/" est pris tel quel.
import fs from 'node:fs'
import path from 'node:path'
import { ROOT, SERVICES_DIR, SRC_DIR, toPosix } from './root'

export function resolveServiceDir(arg: string): string {
  const a = toPosix(arg).replace(/\/+$/, '')
  return a.startsWith('src/') ? path.join(ROOT, a) : path.join(SERVICES_DIR, a)
}

export function toServiceId(serviceAbs: string): string {
  const rel = toPosix(path.relative(SERVICES_DIR, serviceAbs))
  return rel.startsWith('..') ? toPosix(path.relative(ROOT, serviceAbs)) : rel
}

/** Un service = dossier contenant database/ ou actions/ (jamais database.ts / actions.ts). */
export function isServiceDir(dir: string): boolean {
  return fs.existsSync(path.join(dir, 'database')) || fs.existsSync(path.join(dir, 'actions'))
}

export function collectServiceDirs(root = SERVICES_DIR): string[] {
  const out: string[] = []
  let entries: string[]
  try { entries = fs.readdirSync(root) } catch { return out }
  for (const name of entries) {
    if (name.startsWith('.') || name === 'node_modules') continue
    const full = path.join(root, name)
    if (!fs.statSync(full).isDirectory()) continue
    if (isServiceDir(full)) out.push(full)
    out.push(...collectServiceDirs(full))
  }
  return out
}

/** Services demandés en argument (ou tous si aucun / --all). */
export function pickServiceDirs(args: string[]): string[] {
  const names = args.filter((a) => !a.startsWith('--'))
  if (!names.length || args.includes('--all')) return collectServiceDirs()
  return names.map(resolveServiceDir).filter((d) => {
    if (fs.existsSync(d)) return true
    console.warn(`⚠ Service introuvable : ${d}`)
    return false
  })
}

/** Tous les dossiers .api/ indexés sous src/. */
export function findServiceApis(): Array<{ servicePath: string; apiDir: string; indexPath: string }> {
  const results: Array<{ servicePath: string; apiDir: string; indexPath: string }> = []
  const walk = (dir: string) => {
    let names: string[]
    try { names = fs.readdirSync(dir) } catch { return }
    for (const name of names) {
      const full = path.join(dir, name)
      let isDir = false
      try { isDir = fs.statSync(full).isDirectory() } catch { continue }
      if (!isDir || name === 'node_modules') continue
      if (name === '.api') {
        const indexPath = path.join(full, 'index.json')
        if (fs.existsSync(indexPath)) results.push({ servicePath: toServiceId(dir), apiDir: full, indexPath })
      } else walk(full)
    }
  }
  walk(SRC_DIR)
  return results
}
