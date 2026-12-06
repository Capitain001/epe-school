import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { collectServiceDirs } from '../utils/services'
import { relativePath } from '../utils/root'

interface ApiEntry {
  name: string
  kind: 'query' | 'mutation'
  file: string
  input: string | null
}

function collectActions(serviceDirectory: string): ApiEntry[] {
  const actionsDirectory = path.join(serviceDirectory, 'actions')
  if (!fs.existsSync(actionsDirectory)) return []

  const entries: ApiEntry[] = []
  for (const file of fs.readdirSync(actionsDirectory, { withFileTypes: true })) {
    if (!file.isFile() || !file.name.endsWith('.ts') || file.name === 'index.ts') continue
    const filePath = path.join(actionsDirectory, file.name)
    const source = fs.readFileSync(filePath, 'utf8')
    const sourceFile = ts.createSourceFile(filePath, source, ts.ScriptTarget.Latest, true)
    const kind = file.name.endsWith('.mutations.ts') ? 'mutation' : 'query'

    for (const statement of sourceFile.statements) {
      if (!ts.isFunctionDeclaration(statement) || !statement.name) continue
      if (!statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)) {
        continue
      }

      const parameter = statement.parameters[0]
      entries.push({
        name: statement.name.text,
        kind,
        file: relativePath(filePath),
        input: parameter?.type?.getText(sourceFile) ?? null,
      })
    }
  }
  return entries.sort((left, right) => left.name.localeCompare(right.name))
}

for (const serviceDirectory of collectServiceDirs()) {
  const actions = collectActions(serviceDirectory)
  if (actions.length === 0) continue

  const outputPath = path.join(serviceDirectory, '.api', 'index.json')
  const manifest = {
    version: 1,
    service: relativePath(serviceDirectory).replace(/^src\/services\//, ''),
    actions,
  }
  fs.mkdirSync(path.dirname(outputPath), { recursive: true })
  fs.writeFileSync(outputPath, `${JSON.stringify(manifest, null, 2)}\n`)
  console.log(`API synchronisée : ${relativePath(outputPath)}`)
}
