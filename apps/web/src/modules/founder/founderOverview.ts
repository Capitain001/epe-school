import 'server-only'
import { prisma } from '@/lib/prisma'
import { getSchoolMetricsSnapshots } from '@/services/school-metrics-snapshot/server'
import { isSchoolHubActive } from '@/modules/sync/replicationPolicy'

export type FounderSiteSyncStatus = 'SYNCED' | 'SYNCING' | 'OFFLINE' | 'NEVER_SYNCED'

export interface FounderSiteMetrics {
  schoolId: string
  schoolName: string
  currency: string
  activeEnrollments: number
  totalReceipts: number
  totalUnpaid: number
  hubActive: boolean
  syncStatus: FounderSiteSyncStatus
  lastReplicationAt: string | null
  metricsComputedAt: string | null
}

function toCents(n: number): number {
  return Math.round(n * 100)
}

function fromCents(cents: number): number {
  return Math.round(cents) / 100
}

/** Agrégat pur multi-sites (lecture seule, D20). */
export function aggregateFounderTotals(sites: readonly FounderSiteMetrics[]) {
  const activeEnrollments = sites.reduce((acc, s) => acc + s.activeEnrollments, 0)
  const totalReceiptsCents = sites.reduce((acc, s) => acc + toCents(s.totalReceipts), 0)
  const totalUnpaidCents = sites.reduce((acc, s) => acc + toCents(s.totalUnpaid), 0)
  const activeHubs = sites.filter((s) => s.hubActive).length
  return {
    sitesCount: sites.length,
    activeHubs,
    activeEnrollments,
    totalReceipts: fromCents(totalReceiptsCents),
    totalUnpaid: fromCents(totalUnpaidCents),
  }
}

/**
 * Détermine l'état de fraîcheur d'un site (§5 #4) :
 * si un rattrapage par niveaux (`tier > 0`) a avancé au-delà du curseur global (`tier = 0`),
 * une ré-réplication / `RESET` est en cours → `SYNCING` plutôt qu'un chiffre partiel trompeur.
 */
export function resolveSiteSyncStatus(input: {
  cursors: readonly { tier: number; lastReplicatedSeq: bigint; lastAckAt: Date | null }[]
  now?: Date
}): { syncStatus: FounderSiteSyncStatus; hubActive: boolean; lastAckAt: Date | null } {
  const now = input.now ?? new Date()
  let lastAckAt: Date | null = null
  let globalSeq = 0
  let maxTierSeq = 0

  for (const cursor of input.cursors) {
    if (cursor.lastAckAt && (!lastAckAt || cursor.lastAckAt.getTime() > lastAckAt.getTime())) {
      lastAckAt = cursor.lastAckAt
    }
    const seq = Number(cursor.lastReplicatedSeq)
    if (cursor.tier === 0) globalSeq = Math.max(globalSeq, seq)
    else maxTierSeq = Math.max(maxTierSeq, seq)
  }

  if (!lastAckAt) return { syncStatus: 'NEVER_SYNCED', hubActive: false, lastAckAt: null }
  const hubActive = isSchoolHubActive(lastAckAt, now)
  if (!hubActive) return { syncStatus: 'OFFLINE', hubActive: false, lastAckAt }
  if (maxTierSeq > globalSeq) return { syncStatus: 'SYNCING', hubActive: true, lastAckAt }
  return { syncStatus: 'SYNCED', hubActive: true, lastAckAt }
}

/**
 * Vue fondateur multi-sites en lecture seule (D20, T1d-suite Lot 5) :
 * - Lit les agrégats poussés par les hubs (`SchoolMetricsSnapshot`, Q2) en priorité,
 *   sans jamais exiger la réplication des 10 tables finance nominatives sur le cloud.
 * - Repli sur les tables locales uniquement pour une école cloud autonome sans snapshot.
 * - Signale `syncStatus: 'SYNCING'` pendant un `RESET` / rattrapage par niveaux (§5 #4).
 * - Scopé aux écoles où l'utilisateur détient un rôle `ADMIN` ou `DIRECTOR` actif.
 */
export async function getFounderOverview(userId: string) {
  const memberships = await prisma.userSchool.findMany({
    where: {
      userId,
      role: { in: ['ADMIN', 'DIRECTOR'] },
      status: 'ACTIVE',
      school: { deletedAt: null },
    },
    select: {
      school: {
        select: { id: true, name: true, currency: true },
      },
    },
  })

  // Déduplique les écoles si un utilisateur cumule ADMIN + DIRECTOR sur un même site
  const uniqueSchools = new Map<string, { id: string; name: string; currency: string }>()
  for (const m of memberships) uniqueSchools.set(m.school.id, m.school)

  const schoolIds = [...uniqueSchools.keys()]
  const [snapshots, allCursors] = await Promise.all([
    getSchoolMetricsSnapshots(schoolIds),
    schoolIds.length > 0
      ? prisma.replicationCursor.findMany({
          where: { schoolId: { in: schoolIds }, target: 'cloud' },
          select: { schoolId: true, tier: true, lastReplicatedSeq: true, lastAckAt: true },
        })
      : Promise.resolve([]),
  ])

  const snapshotBySchool = new Map(snapshots.map((s) => [s.schoolId, s]))
  const cursorsBySchool = new Map<
    string,
    Array<{ schoolId: string; tier: number; lastReplicatedSeq: bigint; lastAckAt: Date | null }>
  >()
  for (const cursor of allCursors) {
    const list = cursorsBySchool.get(cursor.schoolId)
    if (list) list.push(cursor)
    else cursorsBySchool.set(cursor.schoolId, [cursor])
  }

  const sites: FounderSiteMetrics[] = []

  for (const school of uniqueSchools.values()) {
    const snapshot = snapshotBySchool.get(school.id)
    const syncInfo = resolveSiteSyncStatus({ cursors: cursorsBySchool.get(school.id) ?? [] })

    if (snapshot) {
      sites.push({
        schoolId: school.id,
        schoolName: school.name,
        currency: school.currency,
        activeEnrollments: snapshot.activeEnrollments,
        totalReceipts: fromCents(Number(snapshot.totalReceiptsCents)),
        totalUnpaid: fromCents(Number(snapshot.totalUnpaidCents)),
        hubActive: syncInfo.hubActive,
        syncStatus: syncInfo.syncStatus,
        lastReplicationAt: syncInfo.lastAckAt ? syncInfo.lastAckAt.toISOString() : null,
        metricsComputedAt: snapshot.computedAt.toISOString(),
      })
      continue
    }

    // Repli pour une école cloud autonome (aucun agrégat poussé par un hub)
    const [activeEnrollments, payments, studentFees, allocations] = await Promise.all([
      prisma.enrollment.count({
        where: { schoolId: school.id, status: 'ACTIVE', deletedAt: null },
      }),
      prisma.payment.findMany({
        where: { schoolId: school.id, canceledAt: null },
        select: { amount: true },
      }),
      prisma.studentFee.findMany({
        where: { schoolId: school.id },
        select: { id: true, amountDue: true, discount: true },
      }),
      prisma.paymentAllocation.findMany({
        where: { schoolId: school.id, payment: { canceledAt: null } },
        select: { studentFeeId: true, amount: true },
      }),
    ])

    const receiptsCents = payments.reduce((acc, p) => acc + toCents(Number(p.amount)), 0)
    const paidByFee = new Map<string, number>()
    for (const a of allocations) {
      paidByFee.set(a.studentFeeId, (paidByFee.get(a.studentFeeId) ?? 0) + toCents(Number(a.amount)))
    }
    let unpaidCents = 0
    for (const f of studentFees) {
      const netDueCents = Math.max(0, toCents(Number(f.amountDue)) - toCents(Number(f.discount)))
      const paidCents = paidByFee.get(f.id) ?? 0
      if (netDueCents > paidCents) unpaidCents += netDueCents - paidCents
    }

    sites.push({
      schoolId: school.id,
      schoolName: school.name,
      currency: school.currency,
      activeEnrollments,
      totalReceipts: fromCents(receiptsCents),
      totalUnpaid: fromCents(unpaidCents),
      hubActive: syncInfo.hubActive,
      syncStatus: syncInfo.syncStatus,
      lastReplicationAt: syncInfo.lastAckAt ? syncInfo.lastAckAt.toISOString() : null,
      metricsComputedAt: null,
    })
  }

  sites.sort((a, b) => a.schoolName.localeCompare(b.schoolName, 'fr'))

  return {
    sites,
    totals: aggregateFounderTotals(sites),
  }
}
