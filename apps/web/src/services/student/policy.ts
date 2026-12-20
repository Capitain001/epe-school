// Règles pures du domaine élève (testables sans base de données).

const MATRICULE_SEQUENCE_LENGTH = 4

/** Longueur max du lieu de naissance : la même en saisie directe et à l'import, pour ne jamais tronquer une donnée importée. */
export const BIRTH_PLACE_MAX_LENGTH = 120

/** Préfixe de matricule d'une année d'admission : « 2026 » → matricules « 20260001 »… */
export function matriculePrefix(year: number) {
  return String(year)
}

/**
 * Matricule suivant dans l'école : année d'admission + séquence sur 4 chiffres.
 * `lastMatricule` = plus grand matricule existant du même préfixe (soft-deleted inclus),
 * ou null s'il n'y en a pas encore.
 */
export function nextMatricule(year: number, lastMatricule: string | null) {
  const prefix = matriculePrefix(year)
  const lastSequence = lastMatricule?.startsWith(prefix) ? Number(lastMatricule.slice(prefix.length)) : 0
  const sequence = Number.isFinite(lastSequence) ? lastSequence + 1 : 1
  return `${prefix}${String(sequence).padStart(MATRICULE_SEQUENCE_LENGTH, '0')}`
}

/** L'identité d'un élève vit sur sa personne (`user`) : la remonte au niveau du dossier pour les DTO. */
export function flattenStudentIdentity<Dossier extends { user: object }>(
  record: Dossier,
): Omit<Dossier, 'user'> & Dossier['user'] {
  const { user, ...student } = record
  return { ...student, ...(user as Dossier['user']) }
}
