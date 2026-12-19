// Machine à états pure pour les dépenses (testable sans DB).
import type { ExpenseStatusValue } from './constants'

const ALLOWED_TRANSITIONS: Record<ExpenseStatusValue, readonly ExpenseStatusValue[]> = {
  PENDING: ['APPROVED', 'REJECTED'],
  APPROVED: ['PAID'],
  REJECTED: [],
  PAID: [],
}

/**
 * Transitions autorisées :
 * - `PENDING → APPROVED | REJECTED`
 * - `APPROVED → PAID`
 * Toute autre transition est refusée.
 */
export function canTransitionExpense(
  from: ExpenseStatusValue,
  to: ExpenseStatusValue,
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to)
}

/** Séparation des tâches : le créateur d'une dépense ne peut pas l'approuver ni la rejeter. */
export function canActorApproveExpense(recordedById: string, actorUserId: string): boolean {
  return recordedById !== actorUserId
}
