// Règles pures de rapprochement des tuteurs à l'import (testables sans DB).
// Règle ELEVE : rapprochement par téléphone + nom ; jamais de fusion silencieuse
// si le téléphone est connu avec un nom différent.
import { normalizePersonName } from './studentDuplicates.ts'

export type ExistingGuardianSnapshot = {
  guardianId: string
  userId: string
  firstName: string
  lastName: string
  phone: string
}

export type GuardianMatchResult =
  | { kind: 'CREATE' }
  | { kind: 'REUSE'; guardianId: string; displayName: string; phone: string }
  | {
      kind: 'CONFIRM'
      guardianId: string
      existingDisplayName: string
      phone: string
      message: string
    }

/**
 * Normalise un numéro de téléphone pour la comparaison :
 * garde les chiffres, retire le préfixe international `00` ou `+228` / `228` sur un numéro togolais à 8 chiffres.
 */
export function normalizePhoneNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return ''
  const without00 = digits.startsWith('00') ? digits.slice(2) : digits
  if (without00.length === 11 && without00.startsWith('228')) {
    return without00.slice(3)
  }
  return without00
}

function sameGuardianName(
  a: { firstName: string; lastName: string },
  b: { firstName: string; lastName: string },
): boolean {
  const aFirst = normalizePersonName(a.firstName)
  const aLast = normalizePersonName(a.lastName)
  const bFirst = normalizePersonName(b.firstName)
  const bLast = normalizePersonName(b.lastName)
  if (!aLast && !aFirst) return false
  return (aLast === bLast && aFirst === bFirst) || (aLast === bFirst && aFirst === bLast)
}

function formatDisplayName(firstName: string, lastName: string): string {
  return `${firstName.trim()} ${lastName.trim()}`.trim()
}

export function matchGuardianCandidate(
  candidate: { firstName: string; lastName: string; phone: string },
  existingGuardians: readonly ExistingGuardianSnapshot[],
): GuardianMatchResult {
  const targetPhone = normalizePhoneNumber(candidate.phone)
  if (!targetPhone) return { kind: 'CREATE' }

  const phoneMatches = existingGuardians.filter(
    (g) => normalizePhoneNumber(g.phone) === targetPhone,
  )
  if (phoneMatches.length === 0) return { kind: 'CREATE' }

  const exact = phoneMatches.find((g) => sameGuardianName(candidate, g))
  if (exact) {
    return {
      kind: 'REUSE',
      guardianId: exact.guardianId,
      displayName: formatDisplayName(exact.firstName, exact.lastName),
      phone: exact.phone,
    }
  }

  const closest = phoneMatches[0]!
  const existingDisplayName = formatDisplayName(closest.firstName, closest.lastName)
  const candidateDisplayName = formatDisplayName(candidate.firstName, candidate.lastName)
  return {
    kind: 'CONFIRM',
    guardianId: closest.guardianId,
    existingDisplayName,
    phone: closest.phone,
    message: `Le téléphone ${candidate.phone.trim()} est déjà lié à ${existingDisplayName} ; la ligne indique ${candidateDisplayName}.`,
  }
}
