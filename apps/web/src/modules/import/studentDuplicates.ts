// Règles pures de détection de doublons d'élèves à l'import (testables sans DB).
// Respecte les règles métier du plan ELEVE :
//   - comparaison insensible aux accents, à la casse, aux tirets et aux espaces multiples ;
//   - jumeaux (même nom + même date, prénoms différents) autorisés ;
//   - élève actif identique = erreur bloquante ;
//   - ancien élève sorti identique = proposition de réadmission ;
//   - même nom/prénom sans date de naissance d'un côté = homonyme à trancher par ligne ;
//   - matricule et identifiant national uniques dans l'école et dans le fichier.

export type ExistingStudentSnapshot = {
  id: string
  matricule: string
  firstName: string
  lastName: string
  dateOfBirth: string | null
  status: 'ACTIVE' | 'TRANSFERRED' | 'ALUMNI' | 'INACTIVE'
  exitDate: string | null
  nationalId: string | null
}

export type DuplicateCheckRow = {
  rowNumber: number
  firstName: string
  lastName: string
  dateOfBirth: string | null
  matricule: string | null
  nationalId: string | null
}

export type StudentDuplicateFinding =
  | { kind: 'OK' }
  | {
      kind: 'ERROR'
      field: 'matricule' | 'nationalId' | 'lastName'
      message: string
      existingStudentId?: string
      existingMatricule?: string
      duplicateOfRow?: number
    }
  | {
      kind: 'FORMER_STUDENT'
      message: string
      existingStudentId: string
      existingMatricule: string
      exitDate: string | null
    }
  | {
      kind: 'HOMONYM'
      message: string
      existingStudentId: string
      existingMatricule: string
      existingDateOfBirth: string | null
    }

/** Normalise un nom ou prénom : minuscules, sans accents, tirets/apostrophes remplacés par des espaces. */
export function normalizePersonName(value: string): string {
  return value
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[-'’_.,/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function buildStudentNameKey(lastName: string, firstName: string): string {
  return `${normalizePersonName(lastName)}|${normalizePersonName(firstName)}`
}

export function buildStudentIdentityKey(
  lastName: string,
  firstName: string,
  dateOfBirth: string | null,
): string {
  return `${buildStudentNameKey(lastName, firstName)}|${dateOfBirth ?? ''}`
}

function formatFrDate(iso: string | null): string | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null
  const [year, month, day] = iso.split('-')
  return `${day}/${month}/${year}`
}

function formatName(lastName: string, firstName: string): string {
  return `${lastName.trim().toUpperCase()} ${firstName.trim()}`.trim()
}

/**
 * Évalue chaque ligne d'un import élèves face aux élèves existants de l'école et aux lignes précédentes du fichier.
 * Renvoie une map `rowNumber -> StudentDuplicateFinding`.
 */
export function findDuplicateStudentRows(
  rows: readonly DuplicateCheckRow[],
  existingStudents: readonly ExistingStudentSnapshot[],
): Map<number, StudentDuplicateFinding> {
  const findings = new Map<number, StudentDuplicateFinding>()

  const existingByMatricule = new Map<string, ExistingStudentSnapshot>()
  const existingByNationalId = new Map<string, ExistingStudentSnapshot>()
  const existingByNameKey = new Map<string, ExistingStudentSnapshot[]>()

  for (const student of existingStudents) {
    const matKey = student.matricule.trim().toUpperCase()
    if (matKey) existingByMatricule.set(matKey, student)

    if (student.nationalId && student.nationalId.trim()) {
      existingByNationalId.set(student.nationalId.trim().toUpperCase(), student)
    }

    const nameKey = buildStudentNameKey(student.lastName, student.firstName)
    const list = existingByNameKey.get(nameKey) ?? []
    list.push(student)
    existingByNameKey.set(nameKey, list)
  }

  const seenMatricules = new Map<string, number>()
  const seenNationalIds = new Map<string, number>()
  const seenIdentityKeys = new Map<string, number>()
  const seenDatelessNameKeys = new Map<string, number>()

  for (const row of rows) {
    const matKey = row.matricule?.trim().toUpperCase() ?? ''
    if (matKey) {
      const dbMatch = existingByMatricule.get(matKey)
      if (dbMatch) {
        findings.set(row.rowNumber, {
          kind: 'ERROR',
          field: 'matricule',
          message: `Matricule ${row.matricule?.trim()} déjà utilisé par ${formatName(dbMatch.lastName, dbMatch.firstName)}.`,
          existingStudentId: dbMatch.id,
          existingMatricule: dbMatch.matricule,
        })
        continue
      }
      const prevRow = seenMatricules.get(matKey)
      if (prevRow !== undefined) {
        findings.set(row.rowNumber, {
          kind: 'ERROR',
          field: 'matricule',
          message: `Matricule ${row.matricule?.trim()} déjà présent à la ligne ${prevRow}.`,
          duplicateOfRow: prevRow,
        })
        continue
      }
      seenMatricules.set(matKey, row.rowNumber)
    }

    const natKey = row.nationalId?.trim().toUpperCase() ?? ''
    if (natKey) {
      const dbMatch = existingByNationalId.get(natKey)
      if (dbMatch) {
        findings.set(row.rowNumber, {
          kind: 'ERROR',
          field: 'nationalId',
          message: `Identifiant national déjà utilisé par ${formatName(dbMatch.lastName, dbMatch.firstName)} (matricule ${dbMatch.matricule}).`,
          existingStudentId: dbMatch.id,
          existingMatricule: dbMatch.matricule,
        })
        continue
      }
      const prevRow = seenNationalIds.get(natKey)
      if (prevRow !== undefined) {
        findings.set(row.rowNumber, {
          kind: 'ERROR',
          field: 'nationalId',
          message: `Identifiant national déjà présent à la ligne ${prevRow}.`,
          duplicateOfRow: prevRow,
        })
        continue
      }
      seenNationalIds.set(natKey, row.rowNumber)
    }

    const nameKey = buildStudentNameKey(row.lastName, row.firstName)
    const identityKey = buildStudentIdentityKey(row.lastName, row.firstName, row.dateOfBirth)

    // 1. Doublon intra-fichier
    if (row.dateOfBirth) {
      const prevRow = seenIdentityKeys.get(identityKey)
      if (prevRow !== undefined) {
        findings.set(row.rowNumber, {
          kind: 'ERROR',
          field: 'lastName',
          message: `Lignes ${prevRow} et ${row.rowNumber} : même élève.`,
          duplicateOfRow: prevRow,
        })
        continue
      }
      seenIdentityKeys.set(identityKey, row.rowNumber)
    } else {
      const prevRow = seenDatelessNameKeys.get(nameKey)
      if (prevRow !== undefined) {
        findings.set(row.rowNumber, {
          kind: 'ERROR',
          field: 'lastName',
          message: `Lignes ${prevRow} et ${row.rowNumber} : même nom et prénom sans date de naissance.`,
          duplicateOfRow: prevRow,
        })
        continue
      }
      seenDatelessNameKeys.set(nameKey, row.rowNumber)
    }

    // 2. Comparaison avec la base de l'école
    const candidates = existingByNameKey.get(nameKey) ?? []
    if (candidates.length === 0) {
      findings.set(row.rowNumber, { kind: 'OK' })
      continue
    }

    if (row.dateOfBirth) {
      const exactMatch = candidates.find((c) => c.dateOfBirth === row.dateOfBirth)
      if (exactMatch) {
        const display = formatName(exactMatch.lastName, exactMatch.firstName)
        const dobFr = formatFrDate(exactMatch.dateOfBirth)
        if (exactMatch.status === 'ACTIVE') {
          findings.set(row.rowNumber, {
            kind: 'ERROR',
            field: 'lastName',
            message: `${display}${dobFr ? `, né(e) le ${dobFr}` : ''}, existe déjà (matricule ${exactMatch.matricule}).`,
            existingStudentId: exactMatch.id,
            existingMatricule: exactMatch.matricule,
          })
        } else {
          const exitFr = formatFrDate(exactMatch.exitDate)
          findings.set(row.rowNumber, {
            kind: 'FORMER_STUDENT',
            message: `${display} est sorti(e) de l’école${exitFr ? ` le ${exitFr}` : ''} (matricule ${exactMatch.matricule}).`,
            existingStudentId: exactMatch.id,
            existingMatricule: exactMatch.matricule,
            exitDate: exactMatch.exitDate,
          })
        }
        continue
      }

      // Un élève du même nom existe en base mais sans date de naissance pour les départager
      const datelessExisting = candidates.find((c) => c.dateOfBirth === null)
      if (datelessExisting) {
        findings.set(row.rowNumber, {
          kind: 'HOMONYM',
          message: `Un élève du même nom existe déjà (matricule ${datelessExisting.matricule}), sans date de naissance pour les départager.`,
          existingStudentId: datelessExisting.id,
          existingMatricule: datelessExisting.matricule,
          existingDateOfBirth: null,
        })
        continue
      }

      // Même nom/prénom mais dates de naissance distinctes et toutes renseignées → deux personnes différentes
      findings.set(row.rowNumber, { kind: 'OK' })
      continue
    }

    // Ligne sans date de naissance : homonyme possible avec un élève existant du même nom
    const activeCandidate = candidates.find((c) => c.status === 'ACTIVE') ?? candidates[0]!
    findings.set(row.rowNumber, {
      kind: 'HOMONYM',
      message: `Un élève du même nom existe déjà (matricule ${activeCandidate.matricule}), sans date de naissance sur la ligne pour les départager.`,
      existingStudentId: activeCandidate.id,
      existingMatricule: activeCandidate.matricule,
      existingDateOfBirth: activeCandidate.dateOfBirth,
    })
  }

  return findings
}
