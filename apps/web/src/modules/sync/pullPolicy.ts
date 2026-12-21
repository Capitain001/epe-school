// Règles pures du pull incrémental T1a (testables sans DB).

export const SYNC_PULL_DEFAULT_LIMIT = 500
export const SYNC_PULL_MAX_LIMIT = 2000

/** Entités servies à `apps/teacher` (`/api/sync/pull`). `Document` n'y figure jamais : la table n'existe pas sur téléphone. */
export const TEACHER_SYNC_ENTITIES = [
  'TimetableSlot',
  'TimePeriod',
  'Enrollment',
  'Classroom',
  'ClassSubject',
  'Subject',
  'AcademicYear',
  'Term',
  'ClassCouncil',
  'Evaluation',
  'Grade',
  'Attendance',
] as const

/** Entités répliquées hub → cloud (`hubReplicator.ts` uniquement) : le journal de l'enseignant + les pièces jointes (T2b, D14). */
export const REPLICATION_SYNC_ENTITIES = [...TEACHER_SYNC_ENTITIES, 'Document'] as const

export const SYNC_ENTITIES = REPLICATION_SYNC_ENTITIES

export type SyncEntityName = (typeof REPLICATION_SYNC_ENTITIES)[number]

export type SyncWireChange =
  | { entity: SyncEntityName; id: string; op: 'UPSERT'; data: Record<string, unknown> }
  | { entity: SyncEntityName; id: string; op: 'REMOVE' }

export interface SyncChangeJournalRow {
  entity: string
  entityId: string
  seq: bigint | number
  op: 'UPSERT' | 'DELETE'
}

export interface PullCursorInput {
  since: number
  limit: number
}

export function parsePullQueryParams(
  sinceRaw: string | null,
  limitRaw: string | null,
): { ok: true; value: PullCursorInput } | { ok: false; reason: string } {
  const since = sinceRaw === null || sinceRaw === '' ? 0 : Number(sinceRaw)
  if (!Number.isInteger(since) || since < 0) {
    return { ok: false, reason: 'Paramètre since invalide (entier >= 0 attendu).' }
  }

  const limit =
    limitRaw === null || limitRaw === '' ? SYNC_PULL_DEFAULT_LIMIT : Number(limitRaw)
  if (!Number.isInteger(limit) || limit < 1 || limit > SYNC_PULL_MAX_LIMIT) {
    return {
      ok: false,
      reason: `Paramètre limit invalide (1 à ${SYNC_PULL_MAX_LIMIT}).`,
    }
  }

  return { ok: true, value: { since, limit } }
}

/**
 * Évalue la fenêtre de pull (D6) :
 * - Si `since > lastSeq` (hub recréé ou curseur inconnu) → `reset: true`, le client
 *   vide ses tables synchronisées (hors outbox) et repart de 0.
 * - Sinon, pagine jusqu'à `limit` et avance `nextSeq` au dernier `seq` de la page
 *   (ou `lastSeq` quand `hasMore === false`).
 */
export function evaluatePullWindow<T extends { seq: bigint | number }>(input: {
  since: number
  lastSeq: number
  rows: readonly T[]
  limit: number
}): {
  reset: boolean
  page: T[]
  nextSeq: number
  hasMore: boolean
} {
  if (input.since > input.lastSeq) {
    return { reset: true, page: [], nextSeq: 0, hasMore: false }
  }
  const hasMore = input.rows.length > input.limit
  const page = hasMore ? input.rows.slice(0, input.limit) : [...input.rows]
  const lastRowSeq = page.length > 0 ? Number(page[page.length - 1]!.seq) : input.since
  const nextSeq = hasMore ? lastRowSeq : Math.max(input.lastSeq, lastRowSeq)
  return { reset: false, page, nextSeq, hasMore }
}

/**
 * Projette une ligne du journal en changement filaire (D5) :
 * `op === 'DELETE'` ou `projected === null` (hors périmètre acteur / soft-deleted) ⇒ `REMOVE`.
 */
export function projectChangeToWire(
  entity: SyncEntityName,
  entityId: string,
  journalOp: 'UPSERT' | 'DELETE',
  projected: Record<string, unknown> | null,
): SyncWireChange {
  if (journalOp === 'DELETE' || projected === null) {
    return { entity, id: entityId, op: 'REMOVE' }
  }
  return { entity, id: entityId, op: 'UPSERT', data: projected }
}
