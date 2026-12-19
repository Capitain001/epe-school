import 'server-only'
import { prisma } from '@/lib/prisma'
import { isSchoolHubActive } from '@/modules/sync/replicationPolicy'

export interface FounderSiteMetrics {
  schoolId: string
  schoolName: string
  currency: string
  activeEnrollments: number
  totalReceipts: number
  totalUnpaid: number
  hubActive: boolean
  lastReplicationAt: string | null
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
 * Vue fondateur multi-sites en lecture seule (D20) :
 * agrège effectifs actifs, encaissements, impayés et état de réplication hub
 * sur toutes les écoles dont l'utilisateur porte le rôle `FOUNDER`.
 * Jamais d'écriture inter-sites.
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

  const sites: FounderSiteMetrics[] = []

  for (const school of uniqueSchools.values()) {
    const [activeEnrollments, payments, studentFees, allocations, latestCursor] = await Promise.all([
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
      prisma.replicationCursor.findFirst({
        where: { schoolId: school.id, target: 'cloud' },
        orderBy: [{ lastAckAt: 'desc' }],
        select: { lastAckAt: true },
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

    const lastAckAt = latestCursor?.lastAckAt ?? null
    sites.push({
      schoolId: school.id,
      schoolName: school.name,
      currency: school.currency,
      activeEnrollments,
      totalReceipts: fromCents(receiptsCents),
      totalUnpaid: fromCents(unpaidCents),
      hubActive: isSchoolHubActive(lastAckAt),
      lastReplicationAt: lastAckAt ? lastAckAt.toISOString() : null,
    })
  }

  sites.sort((a, b) => a.schoolName.localeCompare(b.schoolName, 'fr'))

  return {
    sites,
    totals: aggregateFounderTotals(sites),
  }
}
