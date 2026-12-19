// Règles pures pour les écrans Lot 6 (Finance : tarifs, remises, soldes, échéanciers, encaissements, Mobile Money).
import type { Tone } from '@epe/ui'

export type DiscountKind = 'PERCENT' | 'FIXED'
export type PaymentMethod = 'CASH' | 'MOBILE_MONEY' | 'CARD' | 'BANK_TRANSFER'
export type PaymentTxStatus = 'RECEIVED' | 'MATCHED' | 'UNMATCHED' | 'REFUNDED'

export const DISCOUNT_KIND_LABEL: Record<DiscountKind, string> = {
  PERCENT: 'Pourcentage (%)',
  FIXED: 'Montant fixe',
}

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  CASH: 'Espèces',
  MOBILE_MONEY: 'Mobile Money',
  CARD: 'Carte',
  BANK_TRANSFER: 'Virement',
}

export const PAYMENT_TX_STATUS_LABEL: Record<PaymentTxStatus, string> = {
  RECEIVED: 'Reçue',
  MATCHED: 'Rapprochée',
  UNMATCHED: 'Non identifiée',
  REFUNDED: 'Remboursée',
}

export const PAYMENT_TX_STATUS_TONE: Record<PaymentTxStatus, Tone> = {
  RECEIVED: 'warning',
  MATCHED: 'success',
  UNMATCHED: 'danger',
  REFUNDED: 'neutral',
}

/** Formate un montant entier/décimal lisible (ex. « 150 000 »). */
export function formatAmount(amount: number): string {
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(amount)
}

/** Décrit le solde d'un frais : soldé, reste dû ou crédit (trop-perçu D3). */
export function describeBalance(balance: number): { label: string; tone: Tone } {
  if (balance === 0) return { label: 'Soldé', tone: 'success' }
  if (balance < 0) return { label: `Crédit ${formatAmount(Math.abs(balance))}`, tone: 'accent' }
  return { label: `Reste ${formatAmount(balance)}`, tone: 'warning' }
}

/** Découpe un montant net en N tranches égales (reste absorbé par la dernière tranche pour Σ exacte). */
export function splitIntoInstallments(
  netDue: number,
  count: number,
  startIsoDate: string,
): { label: string; dueDate: string; amount: number }[] {
  if (netDue <= 0 || count < 1) return []
  const totalCents = Math.round(netDue * 100)
  const baseCents = Math.floor(totalCents / count)
  const remainder = totalCents - baseCents * count
  const start = new Date(`${startIsoDate}T00:00:00.000Z`)

  return Array.from({ length: count }, (_, idx) => {
    const cents = idx === count - 1 ? baseCents + remainder : baseCents
    const due = new Date(start)
    due.setUTCMonth(due.getUTCMonth() + idx)
    return {
      label: `Tranche ${idx + 1}`,
      dueDate: due.toISOString().slice(0, 10),
      amount: cents / 100,
    }
  })
}
