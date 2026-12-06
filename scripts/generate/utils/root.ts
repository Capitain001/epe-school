// scripts/generate/utils/root.ts
// Racine du projet = dossier courant. Les scripts se lancent depuis la racine
// (`bun run generate:...`) : pas de import.meta.url (le projet n'est pas en "type": "module").
import path from 'node:path'

export const ROOT = process.cwd()
export const SRC_DIR = path.join(ROOT, 'src')
export const SERVICES_DIR = path.join(SRC_DIR, 'services')

export const toPosix = (p: string) => p.replace(/\\/g, '/')
export const relPath = (abs: string) => toPosix(path.relative(ROOT, abs))

const C = { y: '\x1b[33m', c: '\x1b[36m', d: '\x1b[2m', b: '\x1b[1m', g: '\x1b[32m', r: '\x1b[0m' }
export const yellow = (s: string) => C.y + s + C.r
export const cyan = (s: string) => C.c + s + C.r
export const dim = (s: string) => C.d + s + C.r
export const bold = (s: string) => C.b + s + C.r
export const green = (s: string) => C.g + s + C.r
