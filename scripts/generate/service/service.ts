import fs from 'node:fs'
import path from 'node:path'
import { ROOT, relativePath } from '../utils/root'
import { loadPrismaSchema } from '../utils/prisma-schema'
import { GLOBAL_CACHE_MODELS, RELATION_SCOPE_PATHS, toKebabCase, toPascalCase } from './config'
import type { ServiceOptions, ServiceScope } from './config'
import { prepareCacheRegistryPatch } from './cache'
import { makeServiceFiles } from './templates'

function optionValue(args: string[], name: string) {
  const prefix = `${name}=`
  const inline = args.find((argument) => argument.startsWith(prefix))
  if (inline) return inline.slice(prefix.length)
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : undefined
}

function parseScope(modelName: string, args: string[], hasSchoolId: boolean): ServiceScope {
  const requested = optionValue(args, '--scope')
  if (args.includes('--global') || requested === 'global') {
    if (hasSchoolId) {
      throw new Error(`${modelName} possède schoolId : le mode global est refusé pour éviter un défaut de cloisonnement`)
    }
    return 'global'
  }
  if (requested === 'school' || requested === 'relation') return requested
  if (requested) throw new Error(`Scope inconnu : ${requested} (attendu school, relation ou global)`)
  if (hasSchoolId) return 'school'
  if (RELATION_SCOPE_PATHS[modelName]) return 'relation'
  if (GLOBAL_CACHE_MODELS.has(modelName)) return 'global'
  throw new Error(`${modelName} n'a pas de schoolId : indiquez --global ou --scope relation --scope-path=...`)
}

function parsePermission(args: string[], schema: ReturnType<typeof loadPrismaSchema>) {
  const permission = optionValue(args, '--permission')
  if (!permission) return undefined
  const resources = schema.enumValues.get('PermissionResource') ?? []
  if (!resources.includes(permission)) {
    throw new Error(`PermissionResource invalide : ${permission}`)
  }
  return permission
}

function main() {
  const args = process.argv.slice(2)
  if (args.includes('--help') || args.includes('-h')) {
    console.log(
      'Usage: bun run generate:service -- <PrismaModel> [--scope=school|relation|global] [--scope-path=relation.some.schoolId] [--permission=RESOURCE] [--hard-delete] [--dry-run] [--overwrite]',
    )
    return
  }

  const modelArgument = args.find((argument) => !argument.startsWith('--'))
  if (!modelArgument) throw new Error('Indiquez le nom du modèle Prisma à scaffold.')

  const schema = loadPrismaSchema()
  const modelName = toPascalCase(modelArgument)
  const model = schema.models.get(modelName)
  if (!model) throw new Error(`Modèle Prisma introuvable : ${modelName}`)

  const hasSchoolId = model.fields.some((field) => field.name === 'schoolId')
  const scope = parseScope(modelName, args, hasSchoolId)
  const scopePathInput = optionValue(args, '--scope-path')
  const scopePath = scope === 'relation'
    ? scopePathInput?.split('.').filter(Boolean) ?? RELATION_SCOPE_PATHS[modelName]
    : undefined
  if (scope === 'school' && !hasSchoolId) {
    throw new Error(`${modelName} n'a pas de champ schoolId ; utilisez un scope relationnel ou global explicite`)
  }
  if (scope === 'relation' && (!scopePath?.length || scopePath[scopePath.length - 1] !== 'schoolId')) {
    throw new Error(`Le scope relationnel de ${modelName} doit finir par schoolId`)
  }

  const hardDelete = args.includes('--hard-delete')
  if (hardDelete && ['Attendance', 'AuditLog', 'Payment'].includes(modelName)) {
    throw new Error(`${modelName} est historique et ne peut pas être supprimé`)
  }
  const options: ServiceOptions = {
    scope,
    scopePath,
    hardDelete,
    permission: parsePermission(args, schema),
  }
  const serviceName = toKebabCase(modelName)
  const serviceDirectory = path.join(ROOT, 'src', 'services', serviceName)
  const overwrite = args.includes('--overwrite')
  const dryRun = args.includes('--dry-run')

  if (fs.existsSync(serviceDirectory) && !overwrite) {
    throw new Error(`${relativePath(serviceDirectory)} existe déjà. Aucun fichier n'a été modifié; utilisez --overwrite explicitement.`)
  }

  const files = makeServiceFiles(model, schema, options)
  const cachePatch = prepareCacheRegistryPatch(modelName)
  const cacheUpdates = [
    { path: cachePatch.keyPath, content: cachePatch.keyContent },
    { path: cachePatch.graphPath, content: cachePatch.graphContent },
  ]

  if (dryRun) {
    for (const file of files.keys()) console.log(`À créer : ${relativePath(path.join(serviceDirectory, file))}`)
    for (const update of cacheUpdates) {
      if (fs.readFileSync(update.path, 'utf8') !== update.content) {
        console.log(`À mettre à jour : ${relativePath(update.path)}`)
      }
    }
    return
  }

  for (const [file, content] of files) {
    const outputPath = path.join(serviceDirectory, file)
    fs.mkdirSync(path.dirname(outputPath), { recursive: true })
    fs.writeFileSync(outputPath, content)
  }
  for (const update of cacheUpdates) fs.writeFileSync(update.path, update.content)
  console.log(`Service ${modelName} généré (${scope}) : ${relativePath(serviceDirectory)}`)
  console.log('Relisez les TODOs et les invariants métier avant d’exposer les actions.')
}

try {
  main()
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
