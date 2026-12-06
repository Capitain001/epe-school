export { RELATION_SCOPE_PATHS as RELATION_SCOPES } from '../service/config'

export const PRISMA_READ_METHODS = new Set([
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'findUnique',
  'findUniqueOrThrow',
  'count',
  'aggregate',
  'groupBy',
])

export const PRISMA_WHERE_METHODS = new Set([
  ...PRISMA_READ_METHODS,
  'update',
  'updateMany',
  'delete',
  'deleteMany',
  'upsert',
])
