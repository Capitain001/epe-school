import 'server-only'
import { prisma } from '@/lib/prisma'
import { evaluatePullWindow } from './pullPolicy'
import {
  serializeReplicationRow,
  type ReplicationWireChange,
} from './replicationBatchPolicy'
import {
  entitiesForTier,
  FULL_REPLICATION_ENTITIES,
  isFullReplicationEntity,
  REPLICATION_ENTITY_REGISTRY,
  type FullReplicationEntityName,
  type ReplicationTier,
} from './replicationRegistry'

type PrismaModelDelegate = {
  findMany: (args: {
    where: Record<string, unknown>
    select: Record<string, boolean>
  }) => Promise<Record<string, unknown>[]>
}

function buildSelect(entity: FullReplicationEntityName): Record<string, boolean> {
  const select: Record<string, boolean> = {}
  for (const col of REPLICATION_ENTITY_REGISTRY[entity].columns) {
    select[col] = true
  }
  return select
}

function getDelegate(entity: FullReplicationEntityName): PrismaModelDelegate {
  const modelName = REPLICATION_ENTITY_REGISTRY[entity].prismaModel
  return (prisma as unknown as Record<string, PrismaModelDelegate>)[modelName]!
}

/**
 * Projection complète des 20 entités répliquées hub → cloud (T1d-suite §2 & §3.1) :
 * - Liste blanche explicite par entité (issue de `REPLICATION_ENTITY_REGISTRY`, jamais `projectEntitiesBatch`).
 * - Inclut les lignes soft-deleted (`deletedAt != null`) afin qu'elles soient répliquées en `UPSERT`
 *   de `deletedAt` plutôt qu'en `DELETE` destructif.
 * - Sérialisation sans perte (`Date` → ISO, `BigInt`/`Decimal` → chaîne).
 */
export async function projectEntitiesForReplication(
  schoolId: string,
  idsByEntity: Map<FullReplicationEntityName, string[]>,
): Promise<Map<string, Record<string, unknown>>> {
  const projected = new Map<string, Record<string, unknown>>()
  const tasks: Promise<void>[] = []

  for (const [entity, ids] of idsByEntity.entries()) {
    if (ids.length === 0) continue
    const spec = REPLICATION_ENTITY_REGISTRY[entity]
    const delegate = getDelegate(entity)
    const where = spec.hasSchoolId
      ? { schoolId, id: { in: ids } }
      : { id: { in: ids } }

    tasks.push(
      delegate
        .findMany({ where, select: buildSelect(entity) })
        .then((rows) => {
          for (const row of rows) {
            const id = String(row.id)
            projected.set(`${entity}:${id}`, serializeReplicationRow(entity, row))
          }
        }),
    )
  }

  await Promise.all(tasks)
  return projected
}

export interface ReplicationPullPage {
  schoolId: string
  reset: boolean
  changes: ReplicationWireChange[]
  nextSeq: number
  hasMore: boolean
  hubLastSeq: number
}

async function pullReplicationForEntities(
  schoolId: string,
  entities: readonly FullReplicationEntityName[],
  since: number,
  limit: number,
): Promise<ReplicationPullPage> {
  const cursor = await prisma.syncCursor.findUnique({
    where: { schoolId },
    select: { lastSeq: true },
  })
  const lastSeq = cursor ? Number(cursor.lastSeq) : 0

  if (since > lastSeq) {
    return {
      schoolId,
      reset: true,
      changes: [],
      nextSeq: 0,
      hasMore: false,
      hubLastSeq: lastSeq,
    }
  }

  const rows = await prisma.syncChange.findMany({
    where: {
      schoolId,
      seq: { gt: BigInt(since) },
      entity: { in: [...entities] },
    },
    orderBy: [{ seq: 'asc' }],
    take: limit + 1,
    select: { entity: true, entityId: true, seq: true, op: true },
  })

  const window = evaluatePullWindow({ since, lastSeq, rows, limit })

  const idsByEntity = new Map<FullReplicationEntityName, string[]>()
  for (const row of window.page) {
    if (!isFullReplicationEntity(row.entity)) continue
    const spec = REPLICATION_ENTITY_REGISTRY[row.entity]
    // Les entités soft-delete sont toujours rechargées (même sur op='DELETE' du journal)
    // pour répliquer `deletedAt` en UPSERT sans violer de FK côté cloud (§3.1).
    if (row.op === 'DELETE' && spec.deleteMode === 'hard') continue
    const list = idsByEntity.get(row.entity)
    if (list) list.push(row.entityId)
    else idsByEntity.set(row.entity, [row.entityId])
  }

  const projectedMap = await projectEntitiesForReplication(schoolId, idsByEntity)

  const changes: ReplicationWireChange[] = []
  for (const row of window.page) {
    if (!isFullReplicationEntity(row.entity)) continue
    const spec = REPLICATION_ENTITY_REGISTRY[row.entity]
    if (row.op === 'DELETE' && spec.deleteMode === 'hard') {
      changes.push({ entity: row.entity, id: row.entityId, op: 'REMOVE' })
      continue
    }
    const data = projectedMap.get(`${row.entity}:${row.entityId}`)
    if (data) {
      changes.push({ entity: row.entity, id: row.entityId, op: 'UPSERT', data })
    } else {
      changes.push({ entity: row.entity, id: row.entityId, op: 'REMOVE' })
    }
  }

  return {
    schoolId,
    reset: false,
    changes,
    nextSeq: window.nextSeq,
    hasMore: window.hasMore,
    hubLastSeq: lastSeq,
  }
}

/** Lecture complète multi-niveaux (régime normal `SINGLE_SNAPSHOT`, §3.1). */
export async function pullReplicationSnapshot(
  schoolId: string,
  since: number,
  limit: number,
): Promise<ReplicationPullPage> {
  return pullReplicationForEntities(schoolId, FULL_REPLICATION_ENTITIES, since, limit)
}

/** Lecture paginée d'un niveau précis (rattrapage / `RESET` `TIERED_CATCHUP`, §3.1). */
export async function pullReplicationTierPage(
  schoolId: string,
  tier: ReplicationTier,
  since: number,
  limit: number,
): Promise<ReplicationPullPage> {
  return pullReplicationForEntities(schoolId, entitiesForTier(tier), since, limit)
}
