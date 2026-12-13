// scripts/generate/service/service.ts
// Scaffold d'un service conforme à skills/service-module-pattern/SKILL.md.
//
//   bun run service:create <nom-kebab> [options]
//
// Options :
//   --model=Model       modèle Prisma (défaut : PascalCase du nom)
//   --cache=KEY         clé CACHE / préfixe d'événements (défaut : SCREAMING_SNAKE du nom)
//   --life=short|long|max   profil cacheLife de la nouvelle clé (défaut : medium)
//   --soft-delete | --hard-delete   force le mode (défaut : détecté via deletedAt)
//   --global            modèle sans schoolId (Plan, User…)
//   --permission=RES    PermissionResource contrôlant l'accès (ex. ACADEMIC_STRUCTURE) ; défaut : rôles ADMIN/DIRECTOR
//   --plural=Xs         pluriel PascalCase des queries de liste
//   --server            génère aussi server.ts (database consommée par pages/layouts)
//   --no-cache-register ne touche pas à key.ts / graph.ts
//   --dry-run | --force
import fs from 'node:fs'
import path from 'node:path'
import { SERVICES_DIR, bold, cyan, dim, green, relPath, yellow } from '../utils/root'
import { loadPrismaSchema } from '../utils/prisma-schema'
import { registerGraph, registerKey, type CacheStatus } from './cache'
import { LIFE_MAP, type LifeOption } from './config'
import { buildCtx, files } from './templates'

const args = process.argv.slice(2)
const flag = (n: string) => args.includes(`--${n}`)
const opt = (n: string) => args.find((a) => a.startsWith(`--${n}=`))?.split('=')[1]
const name = args.find((a) => !a.startsWith('--'))

const pascalOf = (k: string) => k.split('-').map((s) => s[0].toUpperCase() + s.slice(1)).join('')
const camelOf = (p: string) => p[0].toLowerCase() + p.slice(1)
const pluralOf = (p: string) => (/[^aeiou]y$/.test(p) ? p.slice(0, -1) + 'ies' : /(s|x|ch|sh)$/.test(p) ? p + 'es' : p + 's')

function fail(msg: string): never {
  console.error(`✗ ${msg}`)
  process.exit(1)
}

if (!name || !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name)) {
  fail('Usage : bun run service:create <nom-kebab-case> [--model=Model] [--cache=KEY] [--life=short|long|max] [--server] [--dry-run] [--force]')
}
const life = (opt('life') ?? 'medium') as LifeOption
if (!(life in LIFE_MAP)) fail(`--life invalide : ${life} (short|medium|long|max)`)

const dryRun = flag('dry-run')
const schema = loadPrismaSchema()
const pascal = opt('model') ?? pascalOf(name)
const model = schema.models.get(pascal)
if (!model) console.warn(yellow(`⚠ Modèle Prisma « ${pascal} » introuvable dans prisma/schemas/ — champs génériques (name) générés.`))

const camel = camelOf(pascal)
const pluralPascal = opt('plural') ?? pluralOf(pascal)
const cacheKey = opt('cache') ?? name.toUpperCase().replace(/-/g, '_')
const soft = flag('soft-delete') ? true : flag('hard-delete') ? false : undefined
const scoped = flag('global') ? false : undefined

const ctx = buildCtx(
  { kebab: name, pascal, camel, plural: pluralOf(camel), pluralPascal, cacheKey, server: flag('server'), schema, scoped, soft, permission: opt('permission') },
  pascal,
)
if (model && !ctx.scoped && !flag('global')) {
  console.warn(yellow(`⚠ ${pascal} n'a pas de schoolId : généré sans scope (ajuste le where si le modèle est scopé par relation).`))
}

const dir = path.join(SERVICES_DIR, name)
if (fs.existsSync(dir) && !flag('force') && !dryRun) fail(`${relPath(dir)} existe déjà (--force pour écraser).`)

console.log(bold(`\nService ${cyan(name)} — modèle ${pascal} · cache ${cacheKey} · ${ctx.scoped ? 'schoolId' : 'global'} · ${ctx.soft ? 'soft delete' : 'hard delete'}\n`))

for (const [rel, content] of Object.entries(files(ctx))) {
  const abs = path.join(dir, rel)
  console.log(`  ${dryRun ? dim('(dry) ') : green('+ ')}${relPath(abs)}`)
  if (dryRun) continue
  fs.mkdirSync(path.dirname(abs), { recursive: true })
  fs.writeFileSync(abs, content)
}

if (!flag('no-cache-register')) {
  const reg = { cacheKey, slug: name, graphConst: `${cacheKey}_GRAPH`, importPath: `@/services/${name}/cache`, life, dryRun }
  const label: Record<CacheStatus, string> = {
    added: green('ajouté'), exists: dim('déjà présent'),
    'marker-missing': yellow('ancre introuvable → à faire à la main'), 'file-missing': yellow('fichier introuvable'),
  }
  console.log(`\n  cache/server/key.ts   : ${label[registerKey(reg)]}`)
  console.log(`  cache/server/graph.ts : ${label[registerGraph(reg)]}`)
}

console.log(`\nSuite : ${cyan(`bun run generate:types ${name}`)} puis ${cyan('bun run ts:check')} — complète les TODO (rôles/permission, policy.ts).\n`)
