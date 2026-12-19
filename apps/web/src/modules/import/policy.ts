// Règles pures de validation / normalisation des lignes d'import (dry-run, testables sans DB).

export type PeopleImportKind = 'STUDENTS' | 'TEACHERS' | 'GUARDIANS'

export type ImportFieldError = { field: string; message: string }

export type NormalizedStudentRow = {
  firstName: string
  lastName: string
  sex: 'MALE' | 'FEMALE' | null
  dateOfBirth: string | null
  birthPlace: string | null
}

export type NormalizedTeacherRow = {
  firstName: string
  lastName: string
  hireDate: string | null
  employmentType: 'PERMANENT' | 'CONTRACT' | 'VACATAIRE' | null
}

export type NormalizedGuardianRow = {
  firstName: string
  lastName: string
  occupation: string | null
}

export type NormalizedImportRow = NormalizedStudentRow | NormalizedTeacherRow | NormalizedGuardianRow

export type EvaluatedImportRow = {
  rowNumber: number
  status: 'VALID' | 'ERROR'
  data: Record<string, unknown>
  errors: ImportFieldError[]
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const EMPLOYMENT_SET = new Set(['PERMANENT', 'CONTRACT', 'VACATAIRE'])

function cleanText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function parseSex(raw: unknown): { value: 'MALE' | 'FEMALE' | null; error?: string } {
  const text = cleanText(raw).toUpperCase()
  if (!text) return { value: null }
  if (text === 'M' || text === 'MALE' || text === 'H' || text === 'HOMME' || text === 'MASCULIN') {
    return { value: 'MALE' }
  }
  if (text === 'F' || text === 'FEMALE' || text === 'FEMME' || text === 'FEMININ' || text === 'FÉMININ') {
    return { value: 'FEMALE' }
  }
  return { value: null, error: 'Sexe invalide (M/F ou MALE/FEMALE attendu)' }
}

function parseIsoDate(raw: unknown, fieldLabel: string): { value: string | null; error?: string } {
  const text = cleanText(raw)
  if (!text) return { value: null }
  if (!ISO_DATE.test(text)) return { value: null, error: `${fieldLabel} invalide (AAAA-MM-JJ attendu)` }
  const parsed = new Date(`${text}T00:00:00.000Z`)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== text) {
    return { value: null, error: `${fieldLabel} invalide` }
  }
  return { value: text }
}

function validateName(row: Record<string, unknown>, errors: ImportFieldError[]) {
  const firstName = cleanText(row.firstName)
  const lastName = cleanText(row.lastName)
  if (!firstName) errors.push({ field: 'firstName', message: 'Prénom requis' })
  else if (firstName.length > 100) errors.push({ field: 'firstName', message: 'Prénom trop long (100 max)' })
  if (!lastName) errors.push({ field: 'lastName', message: 'Nom requis' })
  else if (lastName.length > 100) errors.push({ field: 'lastName', message: 'Nom trop long (100 max)' })
  return { firstName, lastName }
}

export function validateImportRows(kind: PeopleImportKind, rawRows: readonly Record<string, unknown>[]) {
  const evaluated: EvaluatedImportRow[] = []

  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i] ?? {}
    const rowNumber = i + 1
    const errors: ImportFieldError[] = []
    const { firstName, lastName } = validateName(row, errors)

    if (kind === 'STUDENTS') {
      const sex = parseSex(row.sex)
      if (sex.error) errors.push({ field: 'sex', message: sex.error })

      const dob = parseIsoDate(row.dateOfBirth, 'Date de naissance')
      if (dob.error) errors.push({ field: 'dateOfBirth', message: dob.error })

      const birthPlace = cleanText(row.birthPlace) || null
      if (birthPlace && birthPlace.length > 120) {
        errors.push({ field: 'birthPlace', message: 'Lieu de naissance trop long (120 max)' })
      }

      const normalized: NormalizedStudentRow = {
        firstName,
        lastName,
        sex: sex.value,
        dateOfBirth: dob.value,
        birthPlace,
      }
      evaluated.push({
        rowNumber,
        status: errors.length === 0 ? 'VALID' : 'ERROR',
        data: errors.length === 0 ? normalized : row,
        errors,
      })
    } else if (kind === 'TEACHERS') {
      const hireDate = parseIsoDate(row.hireDate, 'Date d’embauche')
      if (hireDate.error) errors.push({ field: 'hireDate', message: hireDate.error })

      const empRaw = cleanText(row.employmentType).toUpperCase()
      let employmentType: NormalizedTeacherRow['employmentType'] = null
      if (empRaw) {
        if (EMPLOYMENT_SET.has(empRaw)) {
          employmentType = empRaw as NormalizedTeacherRow['employmentType']
        } else {
          errors.push({ field: 'employmentType', message: 'Type de contrat invalide (PERMANENT, CONTRACT, VACATAIRE)' })
        }
      }

      const normalized: NormalizedTeacherRow = {
        firstName,
        lastName,
        hireDate: hireDate.value,
        employmentType,
      }
      evaluated.push({
        rowNumber,
        status: errors.length === 0 ? 'VALID' : 'ERROR',
        data: errors.length === 0 ? normalized : row,
        errors,
      })
    } else {
      const occupation = cleanText(row.occupation) || null
      if (occupation && occupation.length > 120) {
        errors.push({ field: 'occupation', message: 'Profession trop longue (120 max)' })
      }
      const normalized: NormalizedGuardianRow = { firstName, lastName, occupation }
      evaluated.push({
        rowNumber,
        status: errors.length === 0 ? 'VALID' : 'ERROR',
        data: errors.length === 0 ? normalized : row,
        errors,
      })
    }
  }

  const validRows = evaluated.filter((r) => r.status === 'VALID').length
  const errorRows = evaluated.length - validRows
  return {
    rows: evaluated,
    totalRows: evaluated.length,
    validRows,
    errorRows,
  }
}
