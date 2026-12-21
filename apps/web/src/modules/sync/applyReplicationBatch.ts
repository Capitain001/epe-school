import 'server-only'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { findHubEnrollment, touchHubEnrollmentSeenInTx } from '@/services/hub-enrollment/server'
import { upsertSchoolMetricsSnapshotInTx } from '@/services/school-metrics-snapshot/server'
import { findSyncReceipt, recordSyncReceiptInTx } from '@/services/sync-receipt/server'
import { verifyHubReplicateRequest } from './hubAuthPolicy'
import {
  deserializeReplicationRow,
  orderChangesForApply,
  type ReplicationWireChange,
} from './replicationBatchPolicy'
import {
  buildResetDeletionOrder,
  isFullReplicationEntity,
  REPLICATION_ENTITY_REGISTRY,
  type FullReplicationEntityName,
} from './replicationRegistry'

export interface IncomingReplicationMetrics {
  activeEnrollments: number
  totalReceiptsCents: number
  totalUnpaidCents: number
  computedAt: string
}

export interface IncomingReplicationBatch {
  batchId: string
  hubId: string
  schoolId: string
  tier: number
  reset: boolean
  fromSeq: number
  toSeq: number
  changes: Array<{
    entity: string
    id: string
    op: 'UPSERT' | 'REMOVE'
    data?: Record<string, unknown>
  }>
  metricsSnapshot?: IncomingReplicationMetrics
}

export type ApplyReplicationResult =
  | {
      ok: true
      ackedSeq: number
      tier: number
      replayed: boolean
      resetApplied: boolean
      appliedUpserts: number
      appliedDeletes: number
      metricsUpdated: boolean
    }
  | { ok: false; status: number; error: string }

type TxModelDelegate = {
  upsert: (args: {
    where: { id: string }
    create: Record<string, unknown>
    update: Record<string, unknown>
  }) => Promise<unknown>
  deleteMany: (args: { where: Record<string, unknown> }) => Promise<{ count: number }>
}

function getTxDelegate(tx: Prisma.TransactionClient, entity: FullReplicationEntityName): TxModelDelegate {
  const modelName = REPLICATION_ENTITY_REGISTRY[entity].prismaModel
  return (tx as unknown as Record<string, TxModelDelegate>)[modelName]!
}

function buildUpdateData(entity: FullReplicationEntityName, data: Record<string, unknown>): Record<string, unknown> {
  const update: Record<string, unknown> = {}
  const skipSchoolId = REPLICATION_ENTITY_REGISTRY[entity].hasSchoolId
  for (const [k, v] of Object.entries(data)) {
    if (k === 'id') continue
    if (skipSchoolId && k === 'schoolId') continue
    update[k] = v
  }
  return update
}

function hhmm(minuteOfDay: number): string {
  const h = Math.floor(minuteOfDay / 60)
  const m = minuteOfDay % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function parseHhmmMinutes(time: string): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
}

/**
 * Évite toute collision transitoire sur `TimePeriod` (`no_time_period_overlap`, `@@unique([schoolId, order])`,
 * `@@unique([schoolId, label])`) quand un lot met à jour plusieurs périodes existantes (§3.2 #4).
 */
async function parkCollidingTimePeriodsInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  incomingIds: string[],
) {
  const existing = await tx.timePeriod.findMany({
    where: { schoolId },
    select: { id: true, startTime: true, endTime: true },
  })
  const incomingSet = new Set(incomingIds)
  const toPark = existing.filter((p) => incomingSet.has(p.id))
  if (toPark.length <= 1) return

  const occupied = new Uint8Array(24 * 60)
  for (const period of existing) {
    if (incomingSet.has(period.id)) continue
    const start = Math.max(0, parseHhmmMinutes(period.startTime))
    const end = Math.min(24 * 60, parseHhmmMinutes(period.endTime))
    for (let m = start; m < end; m += 1) occupied[m] = 1
  }

  let cursorMinute = 24 * 60 - 2
  const nextFreeMinuteSlot = () => {
    while (cursorMinute >= 0) {
      if (occupied[cursorMinute] === 0) {
        occupied[cursorMinute] = 1
        const start = cursorMinute
        cursorMinute -= 1
        return { startTime: hhmm(start), endTime: hhmm(start + 1) }
      }
      cursorMinute -= 1
    }
    throw new Error('Aucun créneau temporaire libre pour réordonner les périodes')
  }

  for (let i = 0; i < toPark.length; i += 1) {
    const slot = nextFreeMinuteSlot()
    await tx.timePeriod.update({
      where: { id: toPark[i]!.id },
      data: {
        order: -10_000 - i,
        label: `__sync_park_${toPark[i]!.id.slice(0, 8)}_${i}`,
        startTime: slot.startTime,
        endTime: slot.endTime,
      },
    })
  }
}

/**
 * Gère les mises à jour conjointes `AcademicYear` + `Term` (`30_academic.sql` :
 * `zz_trigger_check_year_contains_terms`, `zz_trigger_check_term_within_year`).
 * Les `Term` existants qui se rétrécissent dans les anciennes bornes sont appliqués
 * AVANT le rétrécissement de leur `AcademicYear` ; les autres après.
 */
async function applyAcademicYearsAndTermsInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  years: Array<Extract<ReplicationWireChange, { op: 'UPSERT' }>>,
  terms: Array<Extract<ReplicationWireChange, { op: 'UPSERT' }>>,
  hasCurrentSwitch: boolean,
) {
  if (hasCurrentSwitch) {
    const nextCurrentIds = years.filter((y) => y.data.isCurrent === true).map((y) => y.id)
    await tx.academicYear.updateMany({
      where: { schoolId, isCurrent: true, id: { notIn: nextCurrentIds } },
      data: { isCurrent: false },
    })
  }

  const existingYears =
    years.length > 0
      ? await tx.academicYear.findMany({
          where: { schoolId, id: { in: years.map((y) => y.id) } },
          select: { id: true, startDate: true, endDate: true },
        })
      : []
  const existingYearById = new Map(existingYears.map((y) => [y.id, y]))

  // Pré-passe : si un Term existant du lot a des dates incluses dans l'ancienne AcademicYear,
  // le mettre à jour AVANT un éventuel rétrécissement de son AcademicYear.
  const preAppliedTermIds = new Set<string>()
  if (terms.length > 0 && existingYearById.size > 0) {
    const existingTermIds = new Set(
      (
        await tx.term.findMany({
          where: { schoolId, id: { in: terms.map((t) => t.id) } },
          select: { id: true },
        })
      ).map((t) => t.id),
    )

    for (const term of terms) {
      if (!existingTermIds.has(term.id)) continue
      const oldYear = existingYearById.get(String(term.data.academicYearId))
      if (!oldYear) continue
      const newStart = term.data.startDate as Date
      const newEnd = term.data.endDate as Date
      if (newStart >= oldYear.startDate && newEnd <= oldYear.endDate) {
        await tx.term.update({
          where: { id: term.id },
          data: buildUpdateData('Term', term.data) as Prisma.TermUncheckedUpdateInput,
        })
        preAppliedTermIds.add(term.id)
      }
    }
  }

  const yearDelegate = getTxDelegate(tx, 'AcademicYear')
  for (const year of years) {
    await yearDelegate.upsert({
      where: { id: year.id },
      create: year.data,
      update: buildUpdateData('AcademicYear', year.data),
    })
  }

  const termDelegate = getTxDelegate(tx, 'Term')
  for (const term of terms) {
    if (preAppliedTermIds.has(term.id)) continue
    await termDelegate.upsert({
      where: { id: term.id },
      create: term.data,
      update: buildUpdateData('Term', term.data),
    })
  }
}

/**
 * Récepteur et applicateur cloud complet d'un lot de réplication hub → cloud (T1d-suite §3, §4, §5).
 * - Authentifie la requête par signature Ed25519 contre `HubEnrollment` (`ACTIVE` requis).
 * - Idempotent via `SyncReceipt(schoolId, hubId, batchId)`.
 * - Applique `RESET`, upserts 1 → 5, hard deletes 5 → 1, `SchoolMetricsSnapshot`, curseur et reçu
 *   dans UNE transaction atomique avec `SET LOCAL epe.skip_sync_journal = 'on'`.
 */
export async function applyReplicationBatch(input: {
  rawBody: string
  batch: IncomingReplicationBatch
  hubIdHeader: string | null
  timestampHeader: string | null
  signatureHeader: string | null
  now?: Date
}): Promise<ApplyReplicationResult> {
  const now = input.now ?? new Date()
  const { batch } = input

  if (!input.hubIdHeader || input.hubIdHeader !== batch.hubId) {
    return { ok: false, status: 401, error: 'En-tête x-hub-id absent ou incohérent' }
  }

  // 1. Authentification Ed25519 du hub contre HubEnrollment (ACTIVE requis)
  const enrollment = await findHubEnrollment(batch.schoolId, batch.hubId)
  if (!enrollment || enrollment.status !== 'ACTIVE') {
    return { ok: false, status: 401, error: 'Hub non enrôlé ou révoqué' }
  }

  const authCheck = verifyHubReplicateRequest({
    hubId: input.hubIdHeader,
    schoolId: batch.schoolId,
    timestampRaw: input.timestampHeader,
    signatureHex: input.signatureHeader,
    body: input.rawBody,
    publicKeyHex: enrollment.publicKeyHex,
    nowMs: now.getTime(),
  })
  if (!authCheck.ok) {
    return { ok: false, status: 401, error: `Signature hub refusée (${authCheck.reason})` }
  }

  // 2. Idempotence (D18) : rejeu silencieux si le batchId a déjà été appliqué
  const existingReceipt = await findSyncReceipt(batch.schoolId, batch.hubId, batch.batchId)
  if (existingReceipt) {
    return {
      ok: true,
      ackedSeq: batch.toSeq,
      tier: batch.tier,
      replayed: true,
      resetApplied: batch.reset,
      appliedUpserts: 0,
      appliedDeletes: 0,
      metricsUpdated: false,
    }
  }

  // 3. Validation & désérialisation stricte AVANT d'ouvrir la transaction (règle PGlite)
  const validatedChanges: ReplicationWireChange[] = []
  for (const raw of batch.changes) {
    if (!isFullReplicationEntity(raw.entity)) {
      return { ok: false, status: 400, error: `Entité non réplicable : ${raw.entity}` }
    }
    if (raw.op === 'REMOVE') {
      validatedChanges.push({ entity: raw.entity, id: raw.id, op: 'REMOVE' })
      continue
    }
    if (!raw.data || typeof raw.data !== 'object') {
      return { ok: false, status: 400, error: `Données manquantes pour ${raw.entity}:${raw.id}` }
    }
    const deserialized = deserializeReplicationRow(raw.entity, batch.schoolId, raw.id, raw.data)
    if (!deserialized.ok) {
      return { ok: false, status: 400, error: deserialized.reason }
    }
    validatedChanges.push({ entity: raw.entity, id: raw.id, op: 'UPSERT', data: deserialized.data })
  }

  let parsedMetricsComputedAt: Date | null = null
  if (batch.metricsSnapshot) {
    parsedMetricsComputedAt = new Date(batch.metricsSnapshot.computedAt)
    if (Number.isNaN(parsedMetricsComputedAt.getTime())) {
      return { ok: false, status: 400, error: 'Date computedAt de métriques invalide' }
    }
  }

  const plan = orderChangesForApply(validatedChanges)

  // 4. Application atomique dans UNE transaction cloud avec `epe.skip_sync_journal = 'on'`
  await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`SET LOCAL epe.skip_sync_journal = 'on'`)

    // 4a. RESET par école (§5) : niveaux 5 → 1, jamais User ni UserSchool
    if (batch.reset) {
      for (const entity of buildResetDeletionOrder()) {
        await getTxDelegate(tx, entity).deleteMany({ where: { schoolId: batch.schoolId } })
      }
      await tx.replicationCursor.updateMany({
        where: { schoolId: batch.schoolId, hubId: batch.hubId, target: 'cloud' },
        data: { lastReplicatedSeq: BigInt(0) },
      })
    }

    // 4b. Gestion transitoire des TimePeriod (§3.2 #4)
    if (plan.transitions.hasMultipleTimePeriodUpdates) {
      const periodIds = plan.upserts.filter((u) => u.entity === 'TimePeriod').map((u) => u.id)
      await parkCollidingTimePeriodsInTx(tx, batch.schoolId, periodIds)
    }

    // 4c. Gestion conjointe AcademicYear + Term (§3.2 #2 & #3)
    const years = plan.upserts.filter((u) => u.entity === 'AcademicYear')
    const terms = plan.upserts.filter((u) => u.entity === 'Term')
    if (years.length > 0 || terms.length > 0) {
      await applyAcademicYearsAndTermsInTx(tx, batch.schoolId, years, terms, plan.transitions.hasAcademicYearCurrentSwitch)
    }

    // 4d. Autres upserts dans l'ordre strict des niveaux 1 → 5
    for (const change of plan.upserts) {
      if (change.entity === 'AcademicYear' || change.entity === 'Term') continue
      await getTxDelegate(tx, change.entity).upsert({
        where: { id: change.id },
        create: change.data,
        update: buildUpdateData(change.entity, change.data),
      })
    }

    // 4e. Suppressions dures dans l'ordre strict des niveaux 5 → 1
    for (const change of plan.hardDeletes) {
      const spec = REPLICATION_ENTITY_REGISTRY[change.entity]
      const where = spec.hasSchoolId ? { id: change.id, schoolId: batch.schoolId } : { id: change.id }
      await getTxDelegate(tx, change.entity).deleteMany({ where })
    }

    // 4f. Agrégat finance optionnel (Q2 / D20)
    if (batch.metricsSnapshot && parsedMetricsComputedAt) {
      await upsertSchoolMetricsSnapshotInTx(tx, {
        schoolId: batch.schoolId,
        hubId: batch.hubId,
        activeEnrollments: batch.metricsSnapshot.activeEnrollments,
        totalReceiptsCents: BigInt(batch.metricsSnapshot.totalReceiptsCents),
        totalUnpaidCents: BigInt(batch.metricsSnapshot.totalUnpaidCents),
        computedAt: parsedMetricsComputedAt,
      })
    }

    // 4g. Curseur, présence hub et reçu d'idempotence dans la même transaction
    await tx.replicationCursor.upsert({
      where: {
        schoolId_hubId_target_tier: {
          schoolId: batch.schoolId,
          hubId: batch.hubId,
          target: 'cloud',
          tier: batch.tier,
        },
      },
      create: {
        schoolId: batch.schoolId,
        hubId: batch.hubId,
        target: 'cloud',
        tier: batch.tier,
        lastReplicatedSeq: BigInt(batch.toSeq),
        lastAckAt: now,
      },
      update: {
        lastReplicatedSeq: BigInt(batch.toSeq),
        lastAckAt: now,
      },
    })

    await touchHubEnrollmentSeenInTx(tx, batch.schoolId, batch.hubId, now)

    await recordSyncReceiptInTx(tx, {
      schoolId: batch.schoolId,
      deviceId: batch.hubId,
      clientMutationId: batch.batchId,
      resource: 'HUB_REPLICATION',
      outcome: 'APPLIED',
    })
  })

  return {
    ok: true,
    ackedSeq: batch.toSeq,
    tier: batch.tier,
    replayed: false,
    resetApplied: batch.reset,
    appliedUpserts: plan.upserts.length,
    appliedDeletes: plan.hardDeletes.length,
    metricsUpdated: Boolean(batch.metricsSnapshot),
  }
}
