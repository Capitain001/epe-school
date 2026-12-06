import path from 'node:path'

export const ROOT = process.cwd()
export const SRC_DIR = path.join(ROOT, 'src')
export const SERVICES_DIR = path.join(SRC_DIR, 'services')
export const PRISMA_SCHEMA_DIR = path.join(ROOT, 'prisma', 'schemas')

export function toPosix(value: string) {
  return value.replace(/\\/g, '/')
}

export function relativePath(absolutePath: string) {
  return toPosix(path.relative(ROOT, absolutePath))
}
