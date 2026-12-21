// Politiques pures de sérialisation, d'ordonnancement par niveaux et de transitions SQL (T1d-suite, §3 & §5).
import {
  REPLICATION_ENTITY_REGISTRY,
  type FullReplicationEntityName,
  type ReplicationTier,
} from './replicationRegistry.ts'

export type ReplicationWireChange =
  | { entity: FullReplicationEntityName; id: string; op: 'UPSERT'; data: Record<string, unknown> }
  | { entity: FullReplicationEntityName; id: string; op: 'REMOVE' }

export type DeliveryStrategy = 'SINGLE_SNAPSHOT' | 'TIERED_CATCHUP'

/**
 * Choix du mode de livraison (§3.1) :
 * - Delta ≤ `batchSize` : un seul instantané MVCC, trié 1 → 5 et envoyé en un lot atomique.
 * - Delta > `batchSize` (rattrapage / `RESET`) : pagination par niveaux 1 → 5.
 */
export function chooseDeliveryStrategy(input: { totalPendingCount: number; batchSize: number }): DeliveryStrategy {
  return input.totalPendingCount <= input.batchSize ? 'SINGLE_SNAPSHOT' : 'TIERED_CATCHUP'
}

/**
 * Garde anti-course en rattrapage par niveaux (§3.1) :
 * si `SyncCursor.lastSeq` a avancé depuis la lecture du niveau précédent alors qu'on est au niveau L > 1,
 * il faut re-drainer les niveaux 1 .. L-1 avant d'envoyer L.
 */
export function shouldRedrainParentTiers(input: {
  currentTier: ReplicationTier
  hubLastSeqBeforeTier: number
  hubLastSeqNow: number
}): boolean {
  return input.currentTier > 1 && input.hubLastSeqNow > input.hubLastSeqBeforeTier
}

function serializeValue(value: unknown): unknown {
  if (value === null || value === undefined) return null
  if (value instanceof Date) return value.toISOString()
  if (typeof value === 'bigint') return value.toString()
  if (typeof value === 'object' && 'toFixed' in value && typeof (value as { toString: unknown }).toString === 'function') {
    // Prisma Decimal : préserve la précision exacte en chaîne
    return (value as { toString: () => string }).toString()
  }
  return value
}

/**
 * Projette une ligne en ne gardant que la liste blanche de colonnes du registre,
 * sérialisée sans perte (Date → ISO, BigInt/Decimal → chaîne).
 */
export function serializeReplicationRow(
  entity: FullReplicationEntityName,
  row: Record<string, unknown>,
): Record<string, unknown> {
  const spec = REPLICATION_ENTITY_REGISTRY[entity]
  const out: Record<string, unknown> = {}
  for (const col of spec.columns) {
    out[col] = serializeValue(row[col])
  }
  return out
}

export type DeserializeResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; reason: string }

/**
 * Valide et désérialise un payload reçu côté cloud d'après la liste blanche du registre :
 * - rejette toute colonne inconnue ;
 * - vérifie `id` et (si applicable) `schoolId === expectedSchoolId` ;
 * - reconvertit `dateColumns` ISO 8601 en `Date`.
 */
export function deserializeReplicationRow(
  entity: FullReplicationEntityName,
  expectedSchoolId: string,
  expectedId: string,
  wireData: Record<string, unknown>,
): DeserializeResult {
  const spec = REPLICATION_ENTITY_REGISTRY[entity]
  const allowed = new Set<string>(spec.columns)
  const dateCols = new Set<string>(spec.dateColumns)

  for (const key of Object.keys(wireData)) {
    if (!allowed.has(key)) {
      return { ok: false, reason: `Colonne non autorisée '${key}' pour ${entity}` }
    }
  }

  if (wireData.id !== expectedId) {
    return { ok: false, reason: `Identifiant incohérent pour ${entity}` }
  }
  if (spec.hasSchoolId && wireData.schoolId !== expectedSchoolId) {
    return { ok: false, reason: `École incohérente pour ${entity}` }
  }

  const out: Record<string, unknown> = {}
  for (const col of spec.columns) {
    if (!(col in wireData)) {
      return { ok: false, reason: `Colonne obligatoire '${col}' absente pour ${entity}` }
    }
    const raw = wireData[col]
    if (raw === null) {
      out[col] = null
      continue
    }
    if (dateCols.has(col)) {
      if (typeof raw !== 'string') {
        return { ok: false, reason: `Date invalide pour ${entity}.${col}` }
      }
      const parsed = new Date(raw)
      if (Number.isNaN(parsed.getTime())) {
        return { ok: false, reason: `Format de date invalide pour ${entity}.${col}` }
      }
      out[col] = parsed
      continue
    }
    out[col] = raw
  }

  return { ok: true, data: out }
}

export interface OrderedReplicationPlan {
  /** Upserts triés par niveau 1 → 5 (avec AcademicYear `isCurrent=false` avant `true`). */
  upserts: Array<Extract<ReplicationWireChange, { op: 'UPSERT' }>>
  /** Suppressions dures triées par niveau 5 → 1 (uniquement entités `deleteMode === 'hard'`). */
  hardDeletes: Array<Extract<ReplicationWireChange, { op: 'REMOVE' }>>
  /** Signaux de transitions SQL sensibles à gérer dans la transaction cloud (§3.2). */
  transitions: {
    hasAcademicYearCurrentSwitch: boolean
    hasAcademicYearAndTermDates: boolean
    hasMultipleTimePeriodUpdates: boolean
  }
}

/**
 * Ordonne un lot pour application sans violation FK ni collision d'index partiel (§3.1 & §3.2) :
 * - Upserts : niveaux 1 → 5 ; au sein d'`AcademicYear`, `isCurrent = false` passe avant `isCurrent = true`.
 * - Suppressions dures (`REMOVE` sur entités `hard`) : niveaux 5 → 1.
 * - Un `REMOVE` reçu pour une entité `soft` (ne devrait pas arriver en réplication complète) est ignoré des hard deletes.
 */
export function orderChangesForApply(changes: readonly ReplicationWireChange[]): OrderedReplicationPlan {
  const upserts: Array<Extract<ReplicationWireChange, { op: 'UPSERT' }>> = []
  const hardDeletes: Array<Extract<ReplicationWireChange, { op: 'REMOVE' }>> = []

  for (const change of changes) {
    const spec = REPLICATION_ENTITY_REGISTRY[change.entity]
    if (change.op === 'UPSERT') {
      upserts.push(change)
    } else if (spec.deleteMode === 'hard') {
      hardDeletes.push(change)
    }
  }

  upserts.sort((a, b) => {
    const tierDiff = REPLICATION_ENTITY_REGISTRY[a.entity].tier - REPLICATION_ENTITY_REGISTRY[b.entity].tier
    if (tierDiff !== 0) return tierDiff
    if (a.entity === 'AcademicYear' && b.entity === 'AcademicYear') {
      const aCur = a.data.isCurrent === true ? 1 : 0
      const bCur = b.data.isCurrent === true ? 1 : 0
      return aCur - bCur
    }
    return 0
  })

  hardDeletes.sort((a, b) => REPLICATION_ENTITY_REGISTRY[b.entity].tier - REPLICATION_ENTITY_REGISTRY[a.entity].tier)

  const academicYears = upserts.filter((u) => u.entity === 'AcademicYear')
  const terms = upserts.filter((u) => u.entity === 'Term')
  const timePeriods = upserts.filter((u) => u.entity === 'TimePeriod')

  return {
    upserts,
    hardDeletes,
    transitions: {
      hasAcademicYearCurrentSwitch: academicYears.some((y) => y.data.isCurrent === true),
      hasAcademicYearAndTermDates: academicYears.length > 0 && terms.length > 0,
      hasMultipleTimePeriodUpdates: timePeriods.length > 1,
    },
  }
}
