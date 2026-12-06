Ce qui change entre attendancy et epe-school (et qui impose d'adapter plutôt que de copier) :

Tenant : le scope est schoolId, jamais orgId.
Registres de cache : key.ts a bien un marqueur // ⚠ À ÉTENDRE, mais graph.ts n'en a aucun. Le patcheur du scaffold devra s'ancrer sur le dernier import @/services/... et sur la fin de CACHE_GRAPH = { ... } as const.
Gabarits : ceux d'attendancy sont antérieurs à la norme V2 du skill epe-school. Il y manque validateWithId, server.ts, buildError, authAccess({ permission }) et logAuditAsync importé de @/utils/server/audit. Dans epe-school, auth.data.user ne contient que id.
Service de référence absent : le skill cite src/services/entity/, qui n'existe pas dans epe-school. Mon plan est de générer du code actif (et non commenté) avec des TODO.
Contraintes DB : tryConstraint lit CONSTRAINT_ERROR avec des clés de style Prisma 6 ("name,schoolId"). D'après ses propres commentaires, Prisma 7 avec l'adapter pg remonte plutôt le nom de contrainte (AcademicYear_schoolId_name_key), donc ces messages ne s'afficheraient probablement jamais. Le générateur db/constraints.ts produirait src/generated/db-constraints.ts, pour clé les messages sur les vrais noms. Comme epe-school n'a pas de SQL post-migrate, je n'ai pas besoin de db/objects.ts ni de parse.ts.
Environnement d'exécution : les scripts d'attendancy utilisent import.meta.url et des imports en .js. Epe-school n'est pas en "type": "module", donc je prendrai la racine depuis process.cwd().
api.ts : ORG_ID_CHECK devient un contrôle schoolId, avec sa liste d'exemptions spécifique à attendancy à supprimer. La détection de unstable_cache est à remplacer par 'use cache' + cacheTag/cacheLife. Il faut aussi prévoir les modèles scopés par relation (Guardian, GuardianStudent, Message, ChannelMember).

ce qui est prtinant a copieer

scripts/generate/ :

utils/ et service/ : scaffold qui lit le schéma Prisma pour pré-remplir les champs, la validation Valibot, le soft ou hard delete et le mode global
types/ (types, check, clean)
naming/
db/ (constraints + render + test)
api/ (api, sync, summary)
context/
les scripts package.json et docs/cmd/generators.md


aadaptation :
bash

mkdir -p /home/claude/epe-school/scripts/generate/{utils,service,types,naming,db,api,context} && cd /home/claude/epe-school/scripts/generate
cat > utils/root.ts <<'EOF'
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
EOF
cat > utils/services.ts <<'EOF'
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
EOF
cat > utils/prisma-schema.ts <<'EOF'
// scripts/generate/utils/prisma-schema.ts
// Lecture minimale des fichiers prisma/schemas/*.prisma (modèles + enums) pour pré-remplir
// un service. Pas un vrai parseur Prisma : suffisant pour des champs scalaires déclarés sur une ligne.
import fs from 'node:fs'
import path from 'node:path'
import { ROOT } from './root'

export interface PrismaField {
  name: string
  type: string
  optional: boolean
  list: boolean
  attrs: string
  isRelation: boolean
  isEnum: boolean
}
export interface PrismaModel { name: string; fields: PrismaField[] }
export interface PrismaSchema { models: Map<string, PrismaModel>; enums: Set<string> }

const SCALARS = new Set(['String', 'Int', 'BigInt', 'Float', 'Decimal', 'Boolean', 'DateTime', 'Json', 'Bytes'])

export function loadPrismaSchema(dir = path.join(ROOT, 'prisma', 'schemas')): PrismaSchema {
  const models = new Map<string, PrismaModel>()
  const enums = new Set<string>()
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.prisma')) : []
  const sources = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8'))

  for (const src of sources) for (const m of src.matchAll(/^enum\s+(\w+)\s*\{/gm)) enums.add(m[1])
  const modelNames = new Set<string>()
  for (const src of sources) for (const m of src.matchAll(/^model\s+(\w+)\s*\{/gm)) modelNames.add(m[1])

  for (const src of sources) {
    for (const m of src.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)) {
      const fields: PrismaField[] = []
      for (const raw of m[2].split('\n')) {
        const line = raw.replace(/\/\/.*$/, '').trim()
        if (!line || line.startsWith('@@')) continue
        const f = /^(\w+)\s+(\w+)(\[\])?(\?)?\s*(.*)$/.exec(line)
        if (!f) continue
        const [, name, type, list, opt, attrs] = f
        fields.push({
          name, type, optional: !!opt, list: !!list, attrs,
          isRelation: modelNames.has(type), isEnum: enums.has(type),
        })
      }
      models.set(m[1], { name: m[1], fields })
    }
  }
  return { models, enums }
}

const SYSTEM_FIELDS = new Set(['id', 'schoolId', 'createdAt', 'updatedAt', 'deletedAt'])

/** Champs scalaires/enum saisissables à la création (hors id, tenant, horodatages). */
export function writableFields(model: PrismaModel): PrismaField[] {
  return model.fields.filter(
    (f) => !f.isRelation && !f.list && !SYSTEM_FIELDS.has(f.name) && !f.attrs.includes('@updatedAt') &&
      (SCALARS.has(f.type) || f.isEnum),
  )
}
export const hasField = (model: PrismaModel, name: string) => model.fields.some((f) => f.name === name)
EOF
echo ok
Sortie

ok