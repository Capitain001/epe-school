// Règles pures et libellés pour le Lot 4.1 (Caisse, Dépenses & Trésorerie).
import type { Tone } from '@epe/ui'
import { formatAmount } from './financeLot6'

export type ExpenseStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAID'
export type ExpensePaymentMethod = 'CASH' | 'MOBILE_MONEY' | 'BANK_TRANSFER' | 'CHECK'

export const EXPENSE_STATUS_LABEL: Record<ExpenseStatus, string> = {
  PENDING: 'En attente',
  APPROVED: 'Approuvée',
  REJECTED: 'Rejetée',
  PAID: 'Payée',
}

export const EXPENSE_STATUS_TONE: Record<ExpenseStatus, Tone> = {
  PENDING: 'warning',
  APPROVED: 'accent',
  REJECTED: 'danger',
  PAID: 'success',
}

export const EXPENSE_PAYMENT_METHOD_LABEL: Record<ExpensePaymentMethod, string> = {
  CASH: 'Espèces',
  MOBILE_MONEY: 'Mobile Money',
  BANK_TRANSFER: 'Virement',
  CHECK: 'Chèque',
}

/** Décrit l'écart de caisse (compté - théorique) avec son ton visuel. */
export function describeCashDifference(difference: number): { label: string; tone: Tone } {
  if (difference === 0) return { label: 'Équilibre (0)', tone: 'success' }
  if (difference > 0) return { label: `+${formatAmount(difference)} (excédent)`, tone: 'warning' }
  return { label: `${formatAmount(difference)} (manquant)`, tone: 'danger' }
}

/** Retourne l'intervalle `[fromIso, toIso)` en UTC pour un mois `YYYY-MM`. */
export function monthDateRange(ym: string): { fromIso: string; toIso: string } {
  const [yStr, mStr] = ym.split('-')
  const year = Number(yStr)
  const month = Number(mStr)
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    const now = new Date()
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))
    return { fromIso: start.toISOString(), toIso: end.toISOString() }
  }
  const start = new Date(Date.UTC(year, month - 1, 1))
  const end = new Date(Date.UTC(year, month, 1))
  return { fromIso: start.toISOString(), toIso: end.toISOString() }
}

export function currentYearMonth(): string {
  const now = new Date()
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`
}
