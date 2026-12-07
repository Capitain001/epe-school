// Définition unique d'une inscription « courante » (module pur : importable par les autres services).
//
// Une inscription n'est jamais supprimée : elle est close logiquement par `leftAt` (date de sortie).
// `status` ne porte que la raison de la sortie (TRANSFERRED, WITHDRAWN, COMPLETED) ; il vaut ACTIVE
// tant que `leftAt` est null. Tout filtre « l'élève est dans la classe » utilise CURRENT_ENROLLMENT,
// jamais `status: 'ACTIVE'`. `deletedAt` reste réservé à une suppression administrative.
export const CURRENT_ENROLLMENT = { leftAt: null, deletedAt: null } as const

export function isCurrentEnrollment(enrollment: { leftAt: Date | null; deletedAt?: Date | null }) {
  return enrollment.leftAt === null && !enrollment.deletedAt
}
