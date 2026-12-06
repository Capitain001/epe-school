import fs from 'node:fs'
import { findServiceApis } from '../utils/services'
import { relativePath } from '../utils/root'

interface ApiManifest {
  service: string
  actions: Array<{ name: string; kind: 'query' | 'mutation' }>
}

const manifests: ApiManifest[] = []
let hasErrors = false

for (const serviceApi of findServiceApis()) {
  try {
    const manifest = JSON.parse(fs.readFileSync(serviceApi.indexPath, 'utf8')) as ApiManifest
    if (!manifest.service || !Array.isArray(manifest.actions)) {
      throw new Error('format de manifeste invalide')
    }
    manifests.push(manifest)
  } catch (error) {
    hasErrors = true
    console.error(
      `${relativePath(serviceApi.indexPath)} : ${error instanceof Error ? error.message : String(error)}`,
    )
  }
}

if (manifests.length > 0) {
  console.log('Service                 Queries  Mutations  Actions')
  for (const manifest of manifests.sort((left, right) => left.service.localeCompare(right.service))) {
    const queries = manifest.actions.filter((action) => action.kind === 'query').length
    const mutations = manifest.actions.length - queries
    console.log(
      `${manifest.service.padEnd(23)} ${String(queries).padStart(7)}  ${String(mutations).padStart(9)}  ${manifest.actions.length}`,
    )
  }
} else if (!hasErrors) {
  console.log('Aucun manifeste API. Lancez `bun run generate:api:sync`.')
}

if (hasErrors) process.exitCode = 1
