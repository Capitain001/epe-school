import fs from 'node:fs'
import path from 'node:path'
import { ROOT, SERVICES_DIR, SRC_DIR, toPosix } from './root'

export function resolveServiceDir(argument: string) {
  const servicePath = toPosix(argument).replace(/\/+$/, '')
  return servicePath.startsWith('src/')
    ? path.resolve(ROOT, servicePath)
    : path.resolve(SERVICES_DIR, servicePath)
}

export function toServiceId(serviceDirectory: string) {
  const servicePath = toPosix(path.relative(SERVICES_DIR, serviceDirectory))
  return servicePath.startsWith('../')
    ? toPosix(path.relative(ROOT, serviceDirectory))
    : servicePath
}

export function isServiceDir(directory: string) {
  return (
    fs.existsSync(path.join(directory, 'database')) ||
    fs.existsSync(path.join(directory, 'actions'))
  )
}

export function collectServiceDirs(root = SERVICES_DIR): string[] {
  if (!fs.existsSync(root)) return []

  const services: string[] = []
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('.') || entry.name === 'node_modules') {
      continue
    }

    const directory = path.join(root, entry.name)
    if (isServiceDir(directory)) services.push(directory)
    services.push(...collectServiceDirs(directory))
  }
  return services.sort((left, right) => left.localeCompare(right))
}

export function pickServiceDirs(arguments_: string[]) {
  const requested = arguments_.filter((argument) => !argument.startsWith('--'))
  if (!requested.length || arguments_.includes('--all')) return collectServiceDirs()

  return requested.map(resolveServiceDir).filter((directory) => {
    if (fs.existsSync(directory)) return true
    console.error(`Service introuvable : ${directory}`)
    return false
  })
}

export function findServiceApis() {
  const results: Array<{ servicePath: string; apiDir: string; indexPath: string }> = []

  function walk(directory: string) {
    if (!fs.existsSync(directory)) return

    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name === 'node_modules') continue
      const fullPath = path.join(directory, entry.name)
      if (entry.name === '.api') {
        const indexPath = path.join(fullPath, 'index.json')
        if (fs.existsSync(indexPath)) {
          results.push({
            servicePath: toServiceId(path.dirname(fullPath)),
            apiDir: fullPath,
            indexPath,
          })
        }
      } else {
        walk(fullPath)
      }
    }
  }

  walk(SRC_DIR)
  return results.sort((left, right) => left.servicePath.localeCompare(right.servicePath))
}
