import fs from 'node:fs'
import path from 'node:path'
import { PRISMA_SCHEMA_DIR } from './root'

export interface PrismaField {
  name: string
  type: string
  optional: boolean
  list: boolean
  attrs: string
  isRelation: boolean
  isEnum: boolean
}

export interface PrismaModel {
  name: string
  fields: PrismaField[]
  uniqueConstraints: PrismaUniqueConstraint[]
}

export interface PrismaUniqueConstraint {
  name: string
  modelName: string
  fields: string[]
}

export interface PrismaSchema {
  models: Map<string, PrismaModel>
  enums: Set<string>
  enumValues: Map<string, string[]>
  uniqueConstraints: PrismaUniqueConstraint[]
}

const SCALARS = new Set([
  'String',
  'Int',
  'BigInt',
  'Float',
  'Decimal',
  'Boolean',
  'DateTime',
  'Json',
  'Bytes',
])

function readBlocks(source: string, kind: 'model' | 'enum') {
  const blocks: Array<{ name: string; body: string }> = []
  const pattern = new RegExp(`^${kind}\\s+(\\w+)\\s*\\{([\\s\\S]*?)^\\}`, 'gm')
  for (const match of source.matchAll(pattern)) {
    blocks.push({ name: match[1], body: match[2] })
  }
  return blocks
}

function withoutComments(line: string) {
  return line.replace(/\/\/.*$/, '').trim()
}

function extractUniqueConstraints(modelName: string, body: string) {
  const constraints: PrismaUniqueConstraint[] = []

  for (const rawLine of body.split('\n')) {
    const line = withoutComments(rawLine)
    if (!line) continue

    const fieldUnique = /^(\w+)\s+\w+(?:\[\])?(?:\?)?\s+.*@unique(?:\([^)]*map:\s*"([^"]+)"[^)]*\))?/.exec(line)
    if (fieldUnique) {
      const [, field, mappedName] = fieldUnique
      constraints.push({
        name: mappedName ?? `${modelName}_${field}_key`,
        modelName,
        fields: [field],
      })
      continue
    }

    const modelUnique = /^@@unique\(\s*\[([^\]]+)\](.*)\)$/.exec(line)
    if (!modelUnique) continue

    const fields = modelUnique[1]
      .split(',')
      .map((field) => field.trim().replace(/\s*\([^)]*\)$/, ''))
    const mappedName = /\bmap:\s*"([^"]+)"/.exec(modelUnique[2])?.[1]
    constraints.push({
      name: mappedName ?? `${modelName}_${fields.join('_')}_key`,
      modelName,
      fields,
    })
  }

  return constraints
}

export function loadPrismaSchema(directory = PRISMA_SCHEMA_DIR): PrismaSchema {
  if (!fs.existsSync(directory)) {
    throw new Error(`Dossier Prisma introuvable : ${directory}`)
  }

  const files = fs.readdirSync(directory).filter((file) => file.endsWith('.prisma')).sort()
  const sources = files.map((file) => fs.readFileSync(path.join(directory, file), 'utf8'))
  const enumBlocks = sources.flatMap((source) => readBlocks(source, 'enum'))
  const enumNames = new Set(enumBlocks.map(({ name }) => name))
  const enumValues = new Map(
    enumBlocks.map(({ name, body }) => [
      name,
      body
        .split('\n')
        .map(withoutComments)
        .filter((line) => /^[A-Za-z_]\w*$/.test(line)),
    ]),
  )
  const modelBlocks = sources.flatMap((source) => readBlocks(source, 'model'))
  const modelNames = new Set(modelBlocks.map(({ name }) => name))
  const models = new Map<string, PrismaModel>()
  const uniqueConstraints: PrismaUniqueConstraint[] = []

  for (const { name, body } of modelBlocks) {
    const fields: PrismaField[] = []
    for (const rawLine of body.split('\n')) {
      const line = withoutComments(rawLine)
      if (!line || line.startsWith('@@')) continue

      const fieldMatch = /^(\w+)\s+(\w+)(\[\])?(\?)?\s*(.*)$/.exec(line)
      if (!fieldMatch) continue
      const [, fieldName, type, list, optional, attrs] = fieldMatch
      fields.push({
        name: fieldName,
        type,
        optional: Boolean(optional),
        list: Boolean(list),
        attrs,
        isRelation: modelNames.has(type),
        isEnum: enumNames.has(type),
      })
    }

    const constraints = extractUniqueConstraints(name, body)
    uniqueConstraints.push(...constraints)
    models.set(name, { name, fields, uniqueConstraints: constraints })
  }

  return { models, enums: enumNames, enumValues, uniqueConstraints }
}

const SYSTEM_FIELDS = new Set(['id', 'schoolId', 'createdAt', 'updatedAt', 'deletedAt'])

export function writableFields(model: PrismaModel) {
  return model.fields.filter(
    (field) =>
      !field.isRelation &&
      !field.list &&
      !SYSTEM_FIELDS.has(field.name) &&
      !field.attrs.includes('@updatedAt') &&
      (SCALARS.has(field.type) || field.isEnum),
  )
}

export function hasField(model: PrismaModel, name: string) {
  return model.fields.some((field) => field.name === name)
}
