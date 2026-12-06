import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { PRISMA_WHERE_METHODS, RELATION_SCOPES } from './config'
import { ROOT, SRC_DIR, relativePath } from '../utils/root'
import { loadPrismaSchema } from '../utils/prisma-schema'

const schema = loadPrismaSchema()

function sourceFiles(directory: string): string[] {
  if (!fs.existsSync(directory)) return []
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name)
    if (entry.isDirectory()) {
      return entry.name === 'node_modules' || entry.name === '.api' ? [] : sourceFiles(fullPath)
    }
    return entry.isFile() && /\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts')
      ? [fullPath]
      : []
  })
}

function propertyName(name: ts.PropertyName | ts.Expression): string | null {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) return name.text
  return null
}

function propertyChain(expression: ts.Expression): string[] {
  if (ts.isPropertyAccessExpression(expression)) {
    return [...propertyChain(expression.expression), expression.name.text]
  }
  if (ts.isElementAccessExpression(expression) && expression.argumentExpression) {
    const key = propertyName(expression.argumentExpression)
    return key ? [...propertyChain(expression.expression), key] : []
  }
  return []
}

function hasObjectPath(node: ts.Node | undefined, expectedPath: string[]): boolean {
  if (!node || expectedPath.length === 0) return expectedPath.length === 0
  if (!ts.isObjectLiteralExpression(node)) return false

  const [head, ...tail] = expectedPath
  for (const property of node.properties) {
    if (!ts.isPropertyAssignment(property) && !ts.isShorthandPropertyAssignment(property)) continue
    const key = propertyName(property.name)
    if (key !== head) continue
    if (tail.length === 0) return true
    if (ts.isPropertyAssignment(property) && hasObjectPath(property.initializer, tail)) return true
  }
  return false
}

function propertyValue(object: ts.ObjectLiteralExpression, name: string) {
  return object.properties.find(
    (property) =>
      (ts.isPropertyAssignment(property) || ts.isShorthandPropertyAssignment(property)) &&
      propertyName(property.name) === name,
  )
}

function reportScopeIssues(filePath: string, source: string) {
  const sourceFile = ts.createSourceFile(filePath, source, ts.ScriptTarget.Latest, true)
  const issues: string[] = []

  function visit(node: ts.Node) {
    if (ts.isCallExpression(node) && node.arguments.length > 0) {
      const chain = propertyChain(node.expression)
      const method = chain.at(-1)
      const modelIdentifier = chain.at(-2)
      if (method && modelIdentifier && PRISMA_WHERE_METHODS.has(method)) {
        const modelName = `${modelIdentifier[0].toUpperCase()}${modelIdentifier.slice(1)}`
        const model = schema.models.get(modelName)
        const argument = node.arguments[0]
        if (model && ts.isObjectLiteralExpression(argument)) {
          const where = propertyValue(argument, 'where')
          if (where && ts.isPropertyAssignment(where)) {
            const scopePath = model.fields.some((field) => field.name === 'schoolId')
              ? ['schoolId']
              : RELATION_SCOPES[modelName]
            if (scopePath && !hasObjectPath(where.initializer, scopePath)) {
              const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile))
              issues.push(
                `${relativePath(filePath)}:${line + 1} ${modelName}.${method} n'a pas de scope schoolId vérifiable`,
              )
            }
          }
        }
      }
    }
    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return issues
}

const issues: string[] = []
for (const filePath of sourceFiles(path.join(SRC_DIR, 'services'))) {
  const source = fs.readFileSync(filePath, 'utf8')
  if (/\borgId\b/.test(source)) {
    issues.push(`${relativePath(filePath)} contient orgId ; le tenant EPE est schoolId`)
  }
  if (/\bunstable_cache\b/.test(source)) {
    issues.push(`${relativePath(filePath)} utilise unstable_cache ; utiliser "use cache"`)
  }
  issues.push(...reportScopeIssues(filePath, source))
}

if (issues.length > 0) {
  for (const issue of issues) console.error(`- ${issue}`)
  console.error(`${issues.length} problème(s) de scope/cache détecté(s).`)
  process.exitCode = 1
} else {
  console.log(`Vérification API terminée (${path.relative(ROOT, SRC_DIR)}\\services).`)
}
