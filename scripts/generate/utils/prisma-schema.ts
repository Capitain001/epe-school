// scripts/generate/utils/prisma-schema.ts
// Lecture minimale des fichiers prisma/schemas/*.prisma (modèles + enums) pour pré-remplir
// un service. Pas un vrai parseur Prisma : suffisant pour des champs scalaires déclarés sur une ligne.
import fs from 'node:fs'
import path from 'node:path'

export interface PrismaField {
  name: string
  type: string
  optional: boolean
  list: boolean
  attrs: string
  isRelation: boolean
  isEnum: boolean
}
export interface PrismaUnique { fields: string[]; map?: string }
export interface PrismaModel { name: string; fields: PrismaField[]; uniques: PrismaUnique[] }
export interface PrismaSchema { models: Map<string, PrismaModel>; enums: Set<string> }

const SCALARS = new Set(['String', 'Int', 'BigInt', 'Float', 'Decimal', 'Boolean', 'DateTime', 'Json', 'Bytes'])

export function loadPrismaSchema(dir = path.join(process.cwd(), 'prisma', 'schemas')): PrismaSchema {
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.prisma')).sort() : []
  return parsePrismaSources(files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')))
}

export function parsePrismaSources(sources: string[]): PrismaSchema {
  const models = new Map<string, PrismaModel>()
  const enums = new Set<string>()

  for (const src of sources) for (const m of src.matchAll(/^enum\s+(\w+)\s*\{/gm)) enums.add(m[1])
  const modelNames = new Set<string>()
  for (const src of sources) for (const m of src.matchAll(/^model\s+(\w+)\s*\{/gm)) modelNames.add(m[1])

  for (const src of sources) {
    for (const m of src.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)) {
      const fields: PrismaField[] = []
      const uniques: PrismaUnique[] = []
      for (const raw of m[2].split('\n')) {
        const line = raw.replace(/\/\/.*$/, '').trim()
        if (line.startsWith('@@unique')) {
          const list = /\[([^\]]+)\]/.exec(line)?.[1]
          if (list) uniques.push({ fields: list.split(',').map((x) => x.trim()), map: /map:\s*"([^"]+)"/.exec(line)?.[1] })
          continue
        }
        if (!line || line.startsWith('@@')) continue
        const f = /^(\w+)\s+(\w+)(\[\])?(\?)?\s*(.*)$/.exec(line)
        if (!f) continue
        const [, name, type, list, opt, attrs] = f
        fields.push({
          name, type, optional: !!opt, list: !!list, attrs,
          isRelation: modelNames.has(type), isEnum: enums.has(type),
        })
      }
      models.set(m[1], { name: m[1], fields, uniques })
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
