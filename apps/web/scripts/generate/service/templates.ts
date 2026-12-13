// scripts/generate/service/templates.ts
// Gabarits d'un service, alignés sur skills/service-module-pattern/SKILL.md (epe-school) :
// code actif (pas de mode commenté), 1 modèle = 1 service, scope `schoolId`,
// mutations → database/ (qui invalide le cache), actions → authAccess + safeParse + buildError.
// Style de code = celui de src/services/academic-year (sans point-virgule, quotes simples).
import type { PrismaField, PrismaModel, PrismaSchema } from '../utils/prisma-schema'
import { hasField, writableFields } from '../utils/prisma-schema'
import { DEFAULT_ROLES } from './config'

export interface Ctx {
  kebab: string // academic-year
  pascal: string // AcademicYear (modèle + suffixe des fonctions)
  camel: string // academicYear (delegate Prisma + clé d'id : academicYearId)
  plural: string // academicYears
  pluralPascal: string // AcademicYears
  cacheKey: string // ACADEMIC_YEAR (clé CACHE et préfixe d'événements)
  scoped: boolean // le modèle porte schoolId
  soft: boolean // soft delete (deletedAt)
  server: boolean // génère server.ts
  fields: PrismaField[] // champs saisissables
  schema: PrismaSchema
  model?: PrismaModel
  orderBy: string
  permission?: string // PermissionResource (ex. ACADEMIC_STRUCTURE) ; sinon contrôle par rôles
}

const idKey = (c: Ctx) => `${c.camel}Id`
const scopeArg = (c: Ctx) => (c.scoped ? 'schoolId' : '')
const scopeParam = (c: Ctx) => (c.scoped ? 'schoolId: string' : '')
const call = (...a: string[]) => a.filter(Boolean).join(', ')
const inv = (c: Ctx, ev: string, id = '') =>
  `await invalidateEvent('${c.cacheKey}_${ev}'${c.scoped ? ', schoolId' : id ? ', undefined' : ''}${id ? `, ${id}` : ''})`

export function buildCtx(base: Omit<Ctx, 'fields' | 'model' | 'orderBy' | 'scoped' | 'soft'> & Partial<Pick<Ctx, 'scoped' | 'soft'>>, pascalModel: string): Ctx {
  const model = base.schema.models.get(pascalModel)
  const fields = model ? writableFields(model) : []
  const scoped = base.scoped ?? (model ? hasField(model, 'schoolId') : true)
  const soft = base.soft ?? (model ? hasField(model, 'deletedAt') : false)
  const order = model ? ['order', 'name', 'createdAt'].find((f) => hasField(model, f)) : 'name'
  const orderBy = order ? `{ ${order}: '${order === 'createdAt' ? 'desc' : 'asc'}' }` : `{ id: 'asc' }`
  return { ...base, model, fields, scoped, soft, orderBy }
}

// ── Validation Valibot d'un champ Prisma ──────────────────────────────────
function fieldSchema(f: PrismaField): { expr: string; usesEnum?: string; note?: string } {
  const opt = f.optional || f.attrs.includes('@default')
  const wrap = (e: string) => (f.optional ? `v.optional(v.nullable(${e}))` : opt ? `v.optional(${e})` : e)
  if (f.isEnum) return { expr: wrap(`v.enum(${f.type})`), usesEnum: f.type }
  switch (f.type) {
    case 'String': {
      const uuid = f.attrs.includes('@db.Uuid') || /Id$/.test(f.name)
      if (uuid) return { expr: wrap(`v.pipe(v.string(), v.uuid('Identifiant invalide'))`) }
      const max = f.name === 'name' ? 100 : 255
      const req = f.optional ? '' : `v.minLength(1, 'Requis'), `
      return { expr: wrap(`v.pipe(v.string(), v.trim(), ${req}v.maxLength(${max}))`) }
    }
    case 'Int': return { expr: wrap('v.pipe(v.number(), v.integer())') }
    case 'Float': case 'Decimal': return { expr: wrap('v.pipe(v.number(), v.minValue(0))') }
    case 'BigInt': return { expr: wrap('v.bigint()') }
    case 'Boolean': return { expr: wrap('v.boolean()') }
    case 'DateTime': return { expr: wrap(`v.pipe(v.string(), v.isoDate('Date invalide'), v.transform((d) => new Date(\`\${d}T00:00:00.000Z\`)))`) }
    default: return { expr: wrap('v.unknown()'), note: `// TODO: schéma pour ${f.type}` }
  }
}

const fieldLines = (c: Ctx) => {
  if (!c.fields.length) return { lines: `  name: v.pipe(v.string(), v.trim(), v.minLength(1, 'Nom requis'), v.maxLength(100)), // TODO: champs du modèle`, enums: [] as string[], picks: `'name'` }
  const enums: string[] = []
  const lines = c.fields.map((f) => {
    const s = fieldSchema(f)
    if (s.usesEnum) enums.push(s.usesEnum)
    return `  ${f.name}: ${s.expr},${s.note ? ` ${s.note}` : ''}`
  })
  return { lines: lines.join('\n'), enums: [...new Set(enums)], picks: c.fields.map((f) => `'${f.name}'`).join(' | ') }
}

// ── Fichiers ──────────────────────────────────────────────────────────────
export function files(c: Ctx): Record<string, string> {
  const id = idKey(c)
  const { lines, enums, picks } = fieldLines(c)
  const P = c.pascal
  const out: Record<string, string> = {}
  type Act = 'READ' | 'CREATE' | 'UPDATE' | 'DELETE'
  const access = (action: Act) =>
    c.permission
      ? `{ permission: { resource: '${c.permission}', action: '${action}' } }`
      : `{ roles: [${DEFAULT_ROLES.join(', ')}] }`
  const selectFields = ['id', ...(c.fields.length ? c.fields.map((f) => f.name) : [])]
  const selectConst = ['{', ...selectFields.map((f) => `  ${f}: true,`), '}'].join('\n')
  const whereBase = (extra = '') => `{ ${[`id: ${id}`, c.scoped ? 'schoolId' : '', c.soft ? 'deletedAt: null' : '', extra].filter(Boolean).join(', ')} }`
  const listWhere = `{ ${[c.scoped ? 'schoolId' : '', c.soft ? 'deletedAt: null' : ''].filter(Boolean).join(', ')} }`

  out['CLAUDE.md'] = `# ${P} (${c.kebab})

Service du modèle \`${P}\` — norme : skills/service-module-pattern/SKILL.md.

## Fichiers

| Fichier | Rôle |
|---------|------|

## Règles propres au service
- TODO : invariants métier de \`${P}\` (déplacer les règles pures dans \`policy.ts\`).
`

  out['index.ts'] = `export * from './actions'\nexport * from './types'\n`
  if (c.server) out['server.ts'] = `import 'server-only'\n\nexport * from './database'\n`

  out['cache.ts'] = `import { CACHE } from '@/cache/server/key'

export const ${c.cacheKey}_GRAPH = {
  ${c.cacheKey}_CREATED: (${scopeParam(c)}) => [CACHE.${c.cacheKey}(${scopeArg(c)})],
  ${c.cacheKey}_UPDATED: (${scopeParam(c) || '_?: string'}, ${id}?: string) => [
    CACHE.${c.cacheKey}(${scopeArg(c)}),
    ...(${id} ? [CACHE.${c.cacheKey}(${call(scopeArg(c) || 'undefined', id)})] : []),
  ],
  ${c.cacheKey}_${c.soft ? 'REMOVED' : 'DELETED'}: (${scopeParam(c) || '_?: string'}, ${id}?: string) => [
    CACHE.${c.cacheKey}(${scopeArg(c)}),
    ...(${id} ? [CACHE.${c.cacheKey}(${call(scopeArg(c) || 'undefined', id)})] : []),
  ],
}
`.replace(/\(_\?: string, /g, '(_scope?: string, ')

  out['types.ts'] = `export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type Create${P}Data = Pick<\n  Prisma.${P}UncheckedCreateInput,\n  ${c.fields.length > 3 ? picks.split(' | ').map((x) => `| ${x}`).join('\n  ') : picks}\n>
export type Update${P}Data = Partial<Create${P}Data>
`
  out['generated.types.ts'] = `// AUTO-GENERATED — ne pas éditer. Régénérer : bun run generate:types ${c.kebab}\nexport {}\n`

  out['validation.ts'] = `import * as v from 'valibot'
${enums.length ? `import { ${enums.join(', ')} } from '@/generated/prisma/browser'\n` : ''}import { validateWithId } from '@/utils/server/validation'
import type { Create${P}Data } from './types'

export const create${P}Schema = v.object({
${lines}
} satisfies Record<keyof Create${P}Data, unknown>)

export type Create${P}Input = v.InferInput<typeof create${P}Schema>
export type Create${P}Output = v.InferOutput<typeof create${P}Schema>

export const update${P}DataSchema = v.partial(create${P}Schema)
export const update${P}Schema = validateWithId('${id}', update${P}DataSchema)

export type Update${P}Input = v.InferInput<typeof update${P}Schema>
export type Update${P}Output = v.InferOutput<typeof update${P}Schema>

export const remove${P}Schema = v.object({
  ${id}: v.pipe(v.string(), v.uuid('Identifiant invalide')),
})

export type Remove${P}Input = v.InferInput<typeof remove${P}Schema>
`

  // ── database ──
  out['database/index.ts'] = `export * from './${c.kebab}.queries'\nexport * from './${c.kebab}.mutations'\n`
  out[`database/${c.kebab}.queries.ts`] = `import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const ${c.camel}Select = ${selectConst} as const

export async function get${c.pluralPascal}(${scopeParam(c)}) {
  'use cache'
  cacheTag(CACHE.${c.cacheKey}(${scopeArg(c)}))
  cacheLife(CACHE.${c.cacheKey}.life)

  return prisma.${c.camel}.findMany({
    where: ${listWhere},
    select: ${c.camel}Select,
    orderBy: ${c.orderBy},
  })
}

export async function get${P}(${call(`${id}: string`, scopeParam(c))}) {
  'use cache'
  cacheTag(CACHE.${c.cacheKey}(${call(scopeArg(c) || 'undefined', id)}))
  cacheLife(CACHE.${c.cacheKey}.life)

  return prisma.${c.camel}.findFirst({
    where: ${whereBase()},
    select: ${c.camel}Select,
  })
}
`.replace(/where: \{ \}/g, 'where: {}')

  out[`database/${c.kebab}.mutations.ts`] = `import { prisma } from '@/lib/prisma'
import { invalidateEvent } from '@/cache/server/graph'
import { tryConstraint } from '@/utils/server/prisma'
import type { Create${P}Output, Update${P}Output } from '../validation'

const ${c.camel}Select = ${selectConst} as const

export async function create${P}(data: Create${P}Output${c.scoped ? ' & { schoolId: string }' : ''}) {
  const ${c.camel} = await tryConstraint(
    prisma.${c.camel}.create({ data, select: ${c.camel}Select }),
  )

  ${inv(c, 'CREATED').replace('schoolId', c.scoped ? 'data.schoolId' : 'schoolId')}
  return ${c.camel}
}

export async function update${P}(${call(`${id}: string`, scopeParam(c), `data: Update${P}Output['data']`)}) {
  const ${c.camel} = await tryConstraint(
    prisma.${c.camel}.update({
      where: ${whereBase()},
      data,
      select: ${c.camel}Select,
    }),
  )

  ${inv(c, 'UPDATED', id)}
  return ${c.camel}
}

export async function ${c.soft ? 'remove' : 'delete'}${P}(${call(`${id}: string`, scopeParam(c))}) {
  ${c.soft
    ? `await prisma.${c.camel}.update({
    where: ${whereBase()},
    data: { deletedAt: new Date() },
    select: { id: true },
  })`
    : `await tryConstraint(
    prisma.${c.camel}.delete({ where: ${whereBase()}, select: { id: true } }),
  )`}

  ${inv(c, c.soft ? 'REMOVED' : 'DELETED', id)}
  return { id: ${id} }
}
`

  // ── actions ──
  const verb = c.soft ? 'remove' : 'delete'
  out['actions/index.ts'] = `export * from './${c.kebab}.queries'\nexport * from './${c.kebab}.mutations'\n`
  out[`actions/${c.kebab}.queries.ts`] = `'use server'

import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { get${c.pluralPascal} } from '../database'

export async function get${c.pluralPascal}Action() {
  const auth = await authAccess(${access('READ')})${c.permission ? '' : " // TODO: { permission: ... } si l'accès est fin"}
  if (!auth.data) return { error: auth.error }

  try {
    return { data: await get${c.pluralPascal}(${c.scoped ? 'auth.data.schoolId' : ''}) }
  } catch (error) {
    return buildError(error)
  }
}
`
  out[`actions/${c.kebab}.mutations.ts`] = `'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { create${P}, ${verb}${P}, update${P} } from '../database'
import {
  create${P}Schema,
  remove${P}Schema,
  update${P}Schema,
  type Create${P}Input,
  type Remove${P}Input,
  type Update${P}Input,
} from '../validation'

export async function create${P}Action(input: Create${P}Input) {
  const auth = await authAccess(${access('CREATE')})
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(create${P}Schema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await create${P}(${c.scoped ? '{ ...parsed.output, schoolId: auth.data.schoolId }' : 'parsed.output'}) }
  } catch (error) {
    return buildError(error)
  }
}

export async function update${P}Action(input: Update${P}Input) {
  const auth = await authAccess(${access('UPDATE')})
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(update${P}Schema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await update${P}(${call(`parsed.output.${id}`, c.scoped ? 'auth.data.schoolId' : '', 'parsed.output.data')}) }
  } catch (error) {
    return buildError(error)
  }
}

export async function ${verb}${P}Action(input: Remove${P}Input) {
  const auth = await authAccess(${access('DELETE')})
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(remove${P}Schema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await ${verb}${P}(${call(`parsed.output.${id}`, c.scoped ? 'auth.data.schoolId' : '')})
    logAuditAsync({
      userId: auth.data.user.id,
      ${c.scoped ? 'schoolId: auth.data.schoolId,\n      ' : ''}action: 'DELETE',
      resource: '${c.cacheKey}', // AuditLog.resource est une String libre
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
`
  return out
}
