import fs from 'node:fs'
import path from 'node:path'
import { collectServiceDirs } from '../utils/services'
import { relativePath } from '../utils/root'

const servicePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const sourceFilePattern = /^[a-z][a-z0-9-]*\.(?:queries|mutations)\.ts$/
const issues: string[] = []

for (const serviceDirectory of collectServiceDirs()) {
  const serviceName = path.basename(serviceDirectory)
  if (!servicePattern.test(serviceName)) {
    issues.push(`${relativePath(serviceDirectory)} : le nom du service doit être en kebab-case`)
  }

  for (const layer of ['actions', 'database']) {
    const layerDirectory = path.join(serviceDirectory, layer)
    if (!fs.existsSync(layerDirectory)) continue
    for (const entry of fs.readdirSync(layerDirectory, { withFileTypes: true })) {
      if (!entry.isFile() || entry.name === 'index.ts') continue
      if (!sourceFilePattern.test(entry.name)) {
        issues.push(
          `${relativePath(path.join(layerDirectory, entry.name))} : attendu <model>.queries.ts ou <model>.mutations.ts`,
        )
      }
    }
  }
}

if (issues.length > 0) {
  for (const issue of issues) console.error(`- ${issue}`)
  process.exitCode = 1
} else {
  console.log('Nommage des services conforme.')
}
