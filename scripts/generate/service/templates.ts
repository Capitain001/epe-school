import type { PrismaField, PrismaModel, PrismaSchema } from '../utils/prisma-schema'
import { NON_DELETABLE_MODELS, toConstantCase, toKebabCase } from './config'
import type { ServiceOptions } from './config'

function lowerFirst(value: string) {
  return value[0].toLowerCase() + value.slice(1)
}

function plural(value: string) {
  if (value.endsWith('y')) return `${value.slice(0, -1)}ies`
  if (value.endsWith('s')) return `${value}es`
  return `${value}s`
}

function enumLiteral(value: string) {
  return JSON.stringify(value)
}

function createFields(model: PrismaModel) {
  return model.fields.filter(
    (field) =>
      !field.isRelation &&
      !field.list &&
      !['id', 'schoolId', 'createdAt', 'updatedAt', 'deletedAt'].includes(field.name) &&
      !field.attrs.includes('@updatedAt'),
  )
}

function selectedFields(model: PrismaModel) {
  return model.fields.filter(
    (field) =>
      !field.isRelation &&
      !field.list &&
      !['password', 'passwordHash', 'token'].includes(field.name),
  )
}

function schemaForField(field: PrismaField, schema: PrismaSchema): string {
  if (field.isEnum) {
    const values = schema.enumValues.get(field.type) ?? []
    return `v.picklist([${values.map(enumLiteral).join(', ')}] as const)`
  }
  switch (field.type) {
    case 'String':
      return field.name.endsWith('Id')
        ? `v.pipe(v.string(), v.uuid('Identifiant invalide'))`
        : 'v.pipe(v.string(), v.trim())'
    case 'Int':
      return 'v.pipe(v.number(), v.integer())'
    case 'BigInt':
      return 'v.bigint()'
    case 'Float':
    case 'Decimal':
      return 'v.number()'
    case 'Boolean':
      return 'v.boolean()'
    case 'DateTime':
      return 'v.date()'
    case 'Json':
      return 'v.custom<Prisma.InputJsonValue>(() => true)'
    case 'Bytes':
      return 'v.instance(Uint8Array)'
    default:
      return 'v.unknown()'
  }
}

function createFieldSchema(field: PrismaField, schema: PrismaSchema) {
  const expression = schemaForField(field, schema)
  if (field.type === 'Json') {
    return field.optional || field.attrs.includes('@default')
      ? `v.optional(${expression})`
      : expression
  }
  return field.optional
    ? `v.optional(v.nullable(${expression}))`
    : field.attrs.includes('@default')
      ? `v.optional(${expression})`
      : expression
}

function scopeArgument(options: ServiceOptions) {
  return options.scope === 'global' ? '' : 'schoolId: string'
}

function scopePredicate(options: ServiceOptions) {
  if (options.scope === 'global') return null
  if (options.scope === 'school') return 'schoolId'

  let expression = 'schoolId'
  for (const key of [...(options.scopePath ?? [])].slice(0, -1).reverse()) {
    expression = `{ ${key}: ${expression} }`
  }
  return expression
}

function whereExpression(model: PrismaModel, options: ServiceOptions, id?: string) {
  const parts: string[] = []
  if (id) parts.push(`id: ${id}`)
  const predicate = scopePredicate(options)
  if (predicate) parts.push(predicate.startsWith('{') ? predicate.slice(2, -2) : `${predicate}`)
  if (model.fields.some((field) => field.name === 'deletedAt')) parts.push('deletedAt: null')
  return `{ ${parts.join(', ')} }`
}

function selectExpression(model: PrismaModel) {
  const fields = selectedFields(model)
  if (!fields.some((field) => field.name === 'id')) fields.unshift({
    name: 'id',
    type: 'String',
    optional: false,
    list: false,
    attrs: '',
    isRelation: false,
    isEnum: false,
  })
  return `{ ${fields.map((field) => `${field.name}: true`).join(', ')} }`
}

function makeTypes(model: PrismaModel, fields: PrismaField[]) {
  const name = model.name
  const keys = fields.map((field) => enumLiteral(field.name)).join(' | ') || 'never'
  return [
    `import type { Prisma } from '@/generated/prisma/client'`,
    '',
    `export type Create${name}Data = Pick<Prisma.${name}UncheckedCreateInput, ${keys}>`,
    `export type Update${name}Data = Partial<Create${name}Data>`,
    '',
  ].join('\n')
}

function makeValidation(model: PrismaModel, fields: PrismaField[], schema: PrismaSchema) {
  const name = model.name
  const imports = [
    `import * as v from 'valibot'`,
    ...(fields.some((field) => field.type === 'Json')
      ? [`import type { Prisma } from '@/generated/prisma/client'`]
      : []),
    `import { validateWithId } from '@/utils/server/validation'`,
    `import type { Create${name}Data, Update${name}Data } from './types'`,
  ]
  const fieldsObject = fields.map(
    (field) => `  ${field.name}: ${createFieldSchema(field, schema)},`,
  )
  const updateObject = fields.map((field) => {
    const schemaExpression = schemaForField(field, schema)
    const optionalSchema =
      field.optional && field.type !== 'Json'
        ? `v.optional(v.nullable(${schemaExpression}))`
        : `v.optional(${schemaExpression})`
    return `  ${field.name}: ${optionalSchema},`
  })
  return [
    ...imports,
    '',
    `export const create${name}Schema = v.object({`,
    ...fieldsObject,
    `} satisfies Record<keyof Create${name}Data, unknown>)`,
    `export type Create${name}Input = v.InferInput<typeof create${name}Schema>`,
    `export type Create${name}Output = v.InferOutput<typeof create${name}Schema>`,
    '',
    `export const update${name}DataSchema = v.object({`,
    ...updateObject,
    `} satisfies Record<keyof Update${name}Data, unknown>)`,
    `export type Update${name}DataInput = v.InferInput<typeof update${name}DataSchema>`,
    `export type Update${name}DataOutput = v.InferOutput<typeof update${name}DataSchema>`,
    '',
    `export const update${name}Schema = validateWithId('${lowerFirst(name)}Id', update${name}DataSchema)`,
    `export type Update${name}Input = v.InferInput<typeof update${name}Schema>`,
    `export type Update${name}Output = v.InferOutput<typeof update${name}Schema>`,
    '',
  ].join('\n')
}

function makeQueries(model: PrismaModel, options: ServiceOptions) {
  const name = model.name
  const variable = lowerFirst(name)
  const constant = toConstantCase(name)
  const args = scopeArgument(options)
  const where = whereExpression(model, options)
  const cacheTag = options.scope === 'global' ? `CACHE.${constant}()` : `CACHE.${constant}(schoolId)`
  return [
    `import { cacheLife, cacheTag } from 'next/cache'`,
    `import { CACHE } from '@/cache/server/key'`,
    `import { prisma } from '@/lib/prisma'`,
    '',
    `export async function get${plural(name)}(${args}) {`,
    `  'use cache'`,
    `  cacheTag(${cacheTag})`,
    `  cacheLife(CACHE.${constant}.life)`,
    '',
    `  return prisma.${variable}.findMany({`,
    `    where: ${where},`,
    `    select: ${selectExpression(model)},`,
    `  })`,
    `}`,
    '',
  ].join('\n')
}

function makeMutation(
  model: PrismaModel,
  options: ServiceOptions,
) {
  const name = model.name
  const variable = lowerFirst(name)
  const constant = toConstantCase(name)
  const idName = `${variable}Id`
  const scoped = options.scope !== 'global'
  const deleteName = NON_DELETABLE_MODELS.has(name)
    ? null
    : options.hardDelete
      ? 'delete'
      : model.fields.some((field) => field.name === 'deletedAt')
        ? 'remove'
        : null
  const eventArgs = options.scope === 'global' ? '' : 'schoolId'
  const where = whereExpression(model, options, idName)

  const lines = options.scope === 'relation' ? [] : [
    `import { prisma } from '@/lib/prisma'`,
    `import { invalidateEvent } from '@/cache/server/graph'`,
    `import { tryConstraint } from '@/utils/server/prisma'`,
    `import type { Create${name}Output, Update${name}DataOutput } from '../validation'`,
    '',
  ]

  if (options.scope === 'relation') {
    lines.push(
      `export async function create${name}(schoolId: string, data: Create${name}Output) {`,
      `  void schoolId`,
      `  void data`,
      `  throw new Error('TODO: valider que chaque relation appartient à schoolId avant la création')`,
      `}`,
      '',
    )
  } else {
    lines.push(
      `export async function create${name}(${scoped ? `schoolId: string, ` : ''}data: Create${name}Output) {`,
      `  const ${variable} = await tryConstraint(prisma.${variable}.create({`,
      `    data: { ...data${options.scope === 'school' ? ', schoolId' : ''} },`,
      `    select: ${selectExpression(model)},`,
      `  }))`,
      `  await invalidateEvent('${constant}_CREATED'${eventArgs ? `, ${eventArgs}` : ''})`,
      `  return ${variable}`,
      `}`,
      '',
    )
  }

  if (options.scope === 'relation') {
    lines.push(
      `export async function update${name}(${idName}: string, schoolId: string, data: Update${name}DataOutput) {`,
      `  void ${idName}`,
      `  void schoolId`,
      `  void data`,
      `  throw new Error('TODO: empêcher le déplacement d’une relation hors de schoolId')`,
      `}`,
      '',
    )
  } else {
    lines.push(
      `export async function update${name}(${idName}: string, ${scoped ? `schoolId: string, ` : ''}data: Update${name}DataOutput) {`,
      `  const ${variable} = await tryConstraint(prisma.${variable}.update({`,
      `    where: ${where},`,
      `    data,`,
      `    select: ${selectExpression(model)},`,
      `  }))`,
      `  await invalidateEvent('${constant}_UPDATED'${eventArgs ? `, ${eventArgs}, ${idName}` : ''})`,
      `  return ${variable}`,
      `}`,
      '',
    )
  }

  if (deleteName) {
    lines.push(
      `export async function ${deleteName}${name}(${idName}: string${scoped ? ', schoolId: string' : ''}) {`,
    )
    if (options.scope === 'relation') {
      lines.push(
        `  void ${idName}`,
        `  void schoolId`,
        `  throw new Error('TODO: valider le scope relationnel avant suppression')`,
      )
    } else {
      lines.push(
        `  const ${variable} = await tryConstraint(prisma.${variable}.${deleteName === 'remove' ? 'update' : 'delete'}({`,
        `    where: ${where},`,
        deleteName === 'remove' ? `    data: { deletedAt: new Date() },` : '',
        `    select: ${selectExpression(model)},`,
        `  }))`,
        `  await invalidateEvent('${constant}_${deleteName === 'remove' ? 'REMOVED' : 'DELETED'}'${eventArgs ? `, ${eventArgs}, ${idName}` : ''})`,
        `  return ${variable}`,
      )
    }
    lines.push('}', '')
  }

  return lines.filter(Boolean).join('\n')
}

function actionAuth(permission: string | undefined, action: string) {
  if (permission) {
    const [resource] = permission.split(':')
    return `authAccess({ permission: { resource: '${resource}', action: '${action}' } })`
  }
  return `authAccess({ roles: ['ADMIN', 'DIRECTOR'] })`
}

function makeQueryActions(model: PrismaModel, options: ServiceOptions) {
  const scoped = options.scope !== 'global'
  return [
    `import { authAccess } from '@/services/auth'`,
    `import { buildError } from '@/utils/server/error'`,
    `import { get${plural(model.name)} } from '../database'`,
    '',
    `export async function get${plural(model.name)}Action() {`,
    `  const auth = await ${actionAuth(options.permission, 'READ')}`,
    `  if (!auth.data) return { error: auth.error }`,
    `  try {`,
    `    return { data: await get${plural(model.name)}(${scoped ? 'auth.data.schoolId' : ''}) }`,
    `  } catch (error) {`,
    `    return buildError(error)`,
    `  }`,
    `}`,
    '',
  ].join('\n')
}

function makeMutationActions(model: PrismaModel, options: ServiceOptions, deleteName: string | null) {
  const name = model.name
  const variable = lowerFirst(name)
  const scoped = options.scope !== 'global'
  const lines = [
    `import { authAccess } from '@/services/auth'`,
    `import { buildError } from '@/utils/server/error'`,
    `import * as v from 'valibot'`,
    `import { create${name}, update${name}${deleteName ? `, ${deleteName}${name}` : ''} } from '../database'`,
    `import { create${name}Schema, update${name}Schema } from '../validation'`,
    `import type { Create${name}Input, Update${name}Input } from '../validation'`,
  ]
  if (deleteName) lines.push(`import { logAuditAsync } from '@/utils/server/audit'`)
  lines.push(
    '',
    `export async function create${model.name}Action(input: Create${model.name}Input) {`,
    `  const auth = await ${actionAuth(options.permission, 'CREATE')}`,
    `  if (!auth.data) return { error: auth.error }`,
    `  const parsed = v.safeParse(create${model.name}Schema, input)`,
    `  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }`,
    `  try {`,
    `    return { data: await create${model.name}(${scoped ? 'auth.data.schoolId, ' : ''}parsed.output) }`,
    `  } catch (error) {`,
    `    return buildError(error)`,
    `  }`,
    `}`,
    '',
    `export async function update${model.name}Action(input: Update${model.name}Input) {`,
    `  const auth = await ${actionAuth(options.permission, 'UPDATE')}`,
    `  if (!auth.data) return { error: auth.error }`,
    `  const parsed = v.safeParse(update${model.name}Schema, input)`,
    `  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }`,
    `  try {`,
    `    return { data: await update${model.name}(parsed.output.${variable}Id, ${scoped ? 'auth.data.schoolId, ' : ''}parsed.output.data) }`,
    `  } catch (error) {`,
    `    return buildError(error)`,
    `  }`,
    `}`,
  )
  if (deleteName) {
    lines.push(
      '',
      `export async function ${deleteName}${model.name}Action(${variable}Id: string) {`,
      `  const auth = await ${actionAuth(options.permission, 'DELETE')}`,
      `  if (!auth.data) return { error: auth.error }`,
      `  try {`,
      `    const data = await ${deleteName}${model.name}(${variable}Id${scoped ? ', auth.data.schoolId' : ''})`,
      `    logAuditAsync({ userId: auth.data.user.id, schoolId: auth.data.schoolId, action: 'DELETE', resource: '${model.name}', resourceId: ${variable}Id })`,
      `    return { data }`,
      `  } catch (error) {`,
      `    return buildError(error)`,
      `  }`,
      `}`,
    )
  }
  lines.push('')
  return lines.join('\n')
}

export function makeServiceFiles(
  model: PrismaModel,
  schema: PrismaSchema,
  options: ServiceOptions,
) {
  const name = model.name
  const serviceName = toKebabCase(name)
  const fields = createFields(model)
  const deleteName = NON_DELETABLE_MODELS.has(name)
    ? null
    : options.hardDelete
      ? 'delete'
      : model.fields.some((field) => field.name === 'deletedAt')
        ? 'remove'
        : null
  const cacheKey = toConstantCase(name)
  const eventNames = [
    `${cacheKey}_CREATED`,
    `${cacheKey}_UPDATED`,
    ...(deleteName ? [`${cacheKey}_${deleteName === 'remove' ? 'REMOVED' : 'DELETED'}`] : []),
  ]
  const eventTags = options.scope === 'global'
    ? `() => [CACHE.${cacheKey}()]`
    : `(schoolId: string, id?: string) => [CACHE.${cacheKey}(schoolId), ...(id ? [CACHE.${cacheKey}(schoolId, id)] : [])]`
  const graphEntries = eventNames
    .map((event) => `  ${event}: ${eventTags},`)
    .join('\n')
  const actionIndex = [
    `export * from './${serviceName}.queries'`,
    `export * from './${serviceName}.mutations'`,
    '',
  ].join('\n')
  const mutationExports = `export { create${name}, update${name}${deleteName ? `, ${deleteName}${name}` : ''} } from './${serviceName}.mutations'`
  const queryExports = `export { get${plural(name)} } from './${serviceName}.queries'`
  const publicExports = [
    `export * from './actions'`,
    `export * from './types'`,
    '',
  ].join('\n')
  const output = new Map<string, string>()
  output.set('types.ts', makeTypes(model, fields))
  output.set('validation.ts', makeValidation(model, fields, schema))
  output.set('generated.types.ts', `// Généré par scripts/generate/types/types.ts — ne pas modifier.\nexport {}\n`)
  output.set('cache.ts', [
    `import { CACHE } from '@/cache/server/key'`,
    '',
    `export const ${cacheKey}_GRAPH = {`,
    graphEntries,
    `} as const`,
    '',
  ].join('\n'))
  output.set(`database/${serviceName}.queries.ts`, makeQueries(model, options))
  output.set(`database/${serviceName}.mutations.ts`, makeMutation(model, options))
  output.set('database/index.ts', `${queryExports}\n${mutationExports}\n`)
  output.set(`actions/${serviceName}.queries.ts`, makeQueryActions(model, options))
  output.set(`actions/${serviceName}.mutations.ts`, makeMutationActions(model, options, deleteName))
  output.set('actions/index.ts', actionIndex)
  output.set('index.ts', publicExports)
  output.set('server.ts', `import 'server-only'\n\nexport * from './database'\n`)
  output.set('CLAUDE.md', [
    `# ${name} service`,
    '',
    `Owns the Prisma \`${name}\` model.`,
    '',
    `- Scope mode: ${options.scope}.`,
    `- Review generated validation and update fields against domain invariants.`,
    `- TODO: document ownership, permissions, cache dependencies, and model-specific rules.`,
    '',
  ].join('\n'))

  return output
}
