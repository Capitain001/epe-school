// Calcul pur de l'agrégat finance par école (`SchoolMetricsSnapshot`, T1d-suite Q2 / D20).
// Arithmétique entière en centimes : exclut les paiements et imputations annulés, ne réplique aucune ligne finance nominative.

export interface SchoolMetricsSnapshotPayload {
  activeEnrollments: number
  totalReceiptsCents: number
  totalUnpaidCents: number
  totalReceipts: number
  totalUnpaid: number
  computedAt: string
}

function toCents(amount: number | string): number {
  const numeric = typeof amount === 'number' ? amount : Number(amount)
  if (!Number.isFinite(numeric)) return 0
  return Math.round(numeric * 100)
}

function fromCents(cents: number): number {
  return Math.round(cents) / 100
}

export function computeSchoolMetricsSnapshot(input: {
  activeEnrollments: number
  payments: readonly { amount: number | string; canceledAt: Date | null }[]
  studentFees: readonly { id: string; amountDue: number | string; discount: number | string }[]
  allocations: readonly { studentFeeId: string; amount: number | string; paymentCanceledAt: Date | null }[]
  computedAt: Date
}): SchoolMetricsSnapshotPayload {
  let totalReceiptsCents = 0
  for (const payment of input.payments) {
    if (payment.canceledAt !== null) continue
    totalReceiptsCents += toCents(payment.amount)
  }

  const paidByFee = new Map<string, number>()
  for (const allocation of input.allocations) {
    if (allocation.paymentCanceledAt !== null) continue
    paidByFee.set(
      allocation.studentFeeId,
      (paidByFee.get(allocation.studentFeeId) ?? 0) + toCents(allocation.amount),
    )
  }

  let totalUnpaidCents = 0
  for (const fee of input.studentFees) {
    const netDueCents = Math.max(0, toCents(fee.amountDue) - toCents(fee.discount))
    const paidCents = paidByFee.get(fee.id) ?? 0
    if (netDueCents > paidCents) {
      totalUnpaidCents += netDueCents - paidCents
    }
  }

  return {
    activeEnrollments: Math.max(0, Math.trunc(input.activeEnrollments)),
    totalReceiptsCents,
    totalUnpaidCents,
    totalReceipts: fromCents(totalReceiptsCents),
    totalUnpaid: fromCents(totalUnpaidCents),
    computedAt: input.computedAt.toISOString(),
  }
}
