import fs from 'node:fs'
import path from 'node:path'

function getExportedQueries(serviceDirectory: string) {
  const databaseDirectory = path.join(serviceDirectory, 'database')
  if (!fs.existsSync(path.join(databaseDirectory, 'index.ts'))) {
    throw new Error(`Barrel database/index.ts manquant dans ${serviceDirectory}`)
  }

  const names = new Set<string>()
  for (const entry of fs.readdirSync(databaseDirectory, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.ts') || entry.name === 'index.ts') continue
    const source = fs.readFileSync(path.join(databaseDirectory, entry.name), 'utf8')
    for (const match of source.matchAll(/\bexport\s+(?:async\s+)?function\s+(get[A-Z]\w*)\s*\(/g)) {
      names.add(match[1])
    }
    for (const match of source.matchAll(/\bexport\s+(?:const|let)\s+(get[A-Z]\w*)\s*=/g)) {
      names.add(match[1])
    }
  }
  return [...names].sort((left, right) => left.localeCompare(right))
}

function toTypeName(functionName: string) {
  return `${functionName[0].toUpperCase()}${functionName.slice(1)}Dto`
}

export function renderGeneratedTypes(serviceDirectory: string) {
  const queries = getExportedQueries(serviceDirectory)
  if (queries.length === 0) {
    return '// Généré par scripts/generate/types/types.ts — ne pas modifier.\nexport {}\n'
  }

  return [
    '// Généré par scripts/generate/types/types.ts — ne pas modifier.',
    `import { ${queries.join(', ')} } from './database'`,
    '',
    ...queries.map(
      (query) => `export type ${toTypeName(query)} = Awaited<ReturnType<typeof ${query}>>`,
    ),
    '',
  ].join('\n')
}

export function generatedTypesPath(serviceDirectory: string) {
  return path.join(serviceDirectory, 'generated.types.ts')
}
