// Règles pures de synthèse de trésorerie (testables sans DB).

function toCents(amount: number): number {
  return Math.round(amount * 100)
}

function fromCents(cents: number): number {
  return Math.round(cents) / 100
}

export interface TreasuryPaymentRow {
  amount: number
  method: string
  isCanceled: boolean
}

export interface TreasuryExpenseRow {
  amount: number
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAID'
  categoryId: string
  categoryName: string
}

export interface TreasurySummary {
  totalReceipts: number
  receiptsByMethod: Record<string, number>
  totalPaidExpenses: number
  paidExpensesByCategory: Array<{ categoryId: string; categoryName: string; total: number }>
  committedApprovedExpenses: number
  pendingExpenses: number
  netBalance: number
}

/**
 * Calcul pur de synthèse de trésorerie.
 * - Encaissements = paiements non annulés (`isCanceled === false`), groupés par méthode.
 * - Décaissements = dépenses `PAID` uniquement (groupées par catégorie).
 * - Engagé à payer = dépenses `APPROVED` (séparé, non déduit du solde net).
 * - Solde net = `totalReceipts - totalPaidExpenses`.
 */
export function computeTreasurySummary(
  payments: readonly TreasuryPaymentRow[],
  expenses: readonly TreasuryExpenseRow[],
): TreasurySummary {
  const methodCents = new Map<string, number>()
  let totalReceiptsCents = 0

  for (const p of payments) {
    if (p.isCanceled) continue
    const cents = toCents(p.amount)
    totalReceiptsCents += cents
    methodCents.set(p.method, (methodCents.get(p.method) ?? 0) + cents)
  }

  const categoryCents = new Map<string, { categoryName: string; cents: number }>()
  let totalPaidCents = 0
  let committedApprovedCents = 0
  let pendingCents = 0

  for (const e of expenses) {
    const cents = toCents(e.amount)
    if (e.status === 'PAID') {
      totalPaidCents += cents
      const prev = categoryCents.get(e.categoryId)
      if (prev) {
        prev.cents += cents
      } else {
        categoryCents.set(e.categoryId, { categoryName: e.categoryName, cents })
      }
    } else if (e.status === 'APPROVED') {
      committedApprovedCents += cents
    } else if (e.status === 'PENDING') {
      pendingCents += cents
    }
  }

  const receiptsByMethod: Record<string, number> = {}
  for (const [method, cents] of methodCents.entries()) {
    receiptsByMethod[method] = fromCents(cents)
  }

  const paidExpensesByCategory = Array.from(categoryCents.entries())
    .map(([categoryId, info]) => ({
      categoryId,
      categoryName: info.categoryName,
      total: fromCents(info.cents),
    }))
    .sort((a, b) => b.total - a.total)

  return {
    totalReceipts: fromCents(totalReceiptsCents),
    receiptsByMethod,
    totalPaidExpenses: fromCents(totalPaidCents),
    paidExpensesByCategory,
    committedApprovedExpenses: fromCents(committedApprovedCents),
    pendingExpenses: fromCents(pendingCents),
    netBalance: fromCents(totalReceiptsCents - totalPaidCents),
  }
}
