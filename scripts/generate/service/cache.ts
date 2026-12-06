import fs from 'node:fs'
import path from 'node:path'
import { ROOT } from '../utils/root'
import { toConstantCase, toKebabCase } from './config'

export interface CacheRegistryPatch {
  keyPath: string
  keyContent: string
  graphPath: string
  graphContent: string
}

export function prepareCacheRegistryPatch(modelName: string) {
  const serviceName = toKebabCase(modelName)
  const cacheKey = toConstantCase(modelName)
  const keyPath = path.join(ROOT, 'src', 'cache', 'server', 'key.ts')
  const graphPath = path.join(ROOT, 'src', 'cache', 'server', 'graph.ts')

  if (!fs.existsSync(keyPath) || !fs.existsSync(graphPath)) {
    throw new Error('Registres de cache src/cache/server/key.ts et graph.ts introuvables')
  }

  let keyContent = fs.readFileSync(keyPath, 'utf8')
  if (!new RegExp(`^\\s*${cacheKey}:\\s*key\\(`, 'm').test(keyContent)) {
    const marker = /^(\s*)\/\/ ⚠ À ÉTENDRE.*$/m
    if (!marker.test(keyContent)) {
      throw new Error('Point d’extension du registre CACHE introuvable dans key.ts')
    }
    keyContent = keyContent.replace(
      marker,
      `  ${cacheKey}: key("${serviceName}", CACHE_LIFE.MEDIUM),\n$&`,
    )
  }

  let graphContent = fs.readFileSync(graphPath, 'utf8')
  const graphName = `${cacheKey}_GRAPH`
  if (!new RegExp(`\\b\\.\\.\\.${graphName}\\b`).test(graphContent)) {
    const importLine = `import { ${graphName} } from "@/services/${serviceName}/cache";`
    if (!graphContent.includes(importLine)) {
      const serviceImports = [...graphContent.matchAll(/^import .* from ['"]@\/services\/.*['"];?$/gm)]
      const cacheImport = [...graphContent.matchAll(/^import .* from ['"]\.\/key['"];?$/gm)]
      const anchor = serviceImports.at(-1) ?? cacheImport.at(-1)
      if (!anchor || anchor.index === undefined) {
        throw new Error('Point d’extension des imports de graph.ts introuvable')
      }
      const insertAt = anchor.index + anchor[0].length
      graphContent = `${graphContent.slice(0, insertAt)}\n${importLine}${graphContent.slice(insertAt)}`
    }

    const graphObject = /(export const CACHE_GRAPH = \{[\s\S]*?)(\n\} as const)/
    if (!graphObject.test(graphContent)) {
      throw new Error('Objet CACHE_GRAPH introuvable dans graph.ts')
    }
    graphContent = graphContent.replace(graphObject, `$1\n  ...${graphName},$2`)
  }

  return { keyPath, keyContent, graphPath, graphContent } satisfies CacheRegistryPatch
}
