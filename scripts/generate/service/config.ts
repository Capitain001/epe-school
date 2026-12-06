export const RELATION_SCOPE_PATHS: Record<string, string[]> = {
  Guardian: ['children', 'some', 'student', 'schoolId'],
  GuardianStudent: ['student', 'schoolId'],
  Message: ['channel', 'schoolId'],
  ChannelMember: ['channel', 'schoolId'],
}

export const NON_DELETABLE_MODELS = new Set(['Attendance', 'AuditLog', 'Payment'])

export const GLOBAL_CACHE_MODELS = new Set(['Plan'])

export type ServiceScope = 'school' | 'global' | 'relation'

export interface ServiceOptions {
  scope: ServiceScope
  scopePath?: string[]
  hardDelete: boolean
  permission?: string
}

export function toKebabCase(value: string) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .toLowerCase()
}

export function toPascalCase(value: string) {
  return value
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join('')
}

export function toConstantCase(value: string) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1_$2')
    .toUpperCase()
}
