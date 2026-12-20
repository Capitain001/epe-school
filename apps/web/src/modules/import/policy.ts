// Règles pures de validation / normalisation des lignes d'import (dry-run, testables sans DB).
import { BIRTH_PLACE_MAX_LENGTH } from '../../services/student/policy.ts'

export type PeopleImportKind = 'STUDENTS' | 'TEACHERS' | 'GUARDIANS'
export type SupportedImportKind = PeopleImportKind | 'GRADES'

export type NormalizedGradeRow = {
  evaluationId: string
  enrollmentId: string
  matricule: string
  status: 'GRADED' | 'ABSENT' | 'EXCUSED' | 'NOT_GRADED'
  score: number | null
  remark: string | null
}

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

export type NormalizedImportRow =
  | NormalizedStudentRow
  | NormalizedTeacherRow
  | NormalizedGuardianRow
  | NormalizedGradeRow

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
      if (birthPlace && birthPlace.length > BIRTH_PLACE_MAX_LENGTH) {
        errors.push({ field: 'birthPlace', message: `Lieu de naissance trop long (${BIRTH_PLACE_MAX_LENGTH} max)` })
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

export function parseGradeImportCell(
  raw: unknown,
): { status: NormalizedGradeRow['status']; score: number | null; error?: undefined } | { error: string } {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return { error: 'Note numérique invalide' }
    return { status: 'GRADED', score: raw }
  }
  const text = cleanText(raw).toUpperCase()
  if (!text) return { status: 'NOT_GRADED', score: null }
  if (text === 'ABS' || text === 'ABSENT') return { status: 'ABSENT', score: null }
  if (text === 'DISP' || text === 'DISPENSE' || text === 'DISPENSÉ' || text === 'EXCUSED') {
    return { status: 'EXCUSED', score: null }
  }
  const num = Number(text.replace(',', '.'))
  if (!Number.isFinite(num)) {
    return { error: 'Note invalide (nombre, ABS ou DISP attendu)' }
  }
  return { status: 'GRADED', score: num }
}

export interface GradeImportValidationContext {
  defaultEvaluationId?: string
  evaluationsById: ReadonlyMap<
    string,
    { id: string; classroomId: string; maxScore: number; isLocked: boolean }
  >
  /** Clé `${matricule.toUpperCase()}::${classroomId}` → `enrollmentId`. */
  activeEnrollmentsByKey: ReadonlyMap<string, string>
}

/**
 * Validation pure des lignes d'import de notes (`ImportKind.GRADES`, Lot 4.2.b).
 * - Clé élève : `matricule` (jamais le nom).
 * - Vérifie : évaluation existante & non verrouillée, élève inscrit dans la classe,
 *   `0 <= score <= maxScore`, ou `ABS` (`ABSENT`) / `DISP` (`EXCUSED`) avec `score = null`.
 */
export function validateGradeImportRows(
  rawRows: readonly Record<string, unknown>[],
  ctx: GradeImportValidationContext,
) {
  const evaluated: EvaluatedImportRow[] = []

  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i] ?? {}
    const rowNumber = i + 1
    const errors: ImportFieldError[] = []

    const matricule = cleanText(row.matricule)
    if (!matricule) errors.push({ field: 'matricule', message: 'Matricule élève requis' })

    const evaluationId = cleanText(row.evaluationId) || ctx.defaultEvaluationId || ''
    const evaluation = evaluationId ? ctx.evaluationsById.get(evaluationId) : undefined
    if (!evaluationId || !evaluation) {
      errors.push({ field: 'evaluationId', message: 'Évaluation introuvable dans cette école' })
    } else if (evaluation.isLocked) {
      errors.push({ field: 'evaluationId', message: 'Évaluation verrouillée (import interdit)' })
    }

    let enrollmentId = ''
    if (matricule && evaluation) {
      const found = ctx.activeEnrollmentsByKey.get(`${matricule.toUpperCase()}::${evaluation.classroomId}`)
      if (!found) {
        errors.push({
          field: 'matricule',
          message: `Élève ${matricule} non inscrit activement dans la classe de cette évaluation`,
        })
      } else {
        enrollmentId = found
      }
    }

    const rawNote = row.note !== undefined ? row.note : row.score
    const parsedNote = parseGradeImportCell(rawNote)
    let status: NormalizedGradeRow['status'] = 'NOT_GRADED'
    let score: number | null = null
    if ('error' in parsedNote && parsedNote.error) {
      errors.push({ field: 'note', message: parsedNote.error })
    } else if (!('error' in parsedNote)) {
      status = parsedNote.status
      score = parsedNote.score
      if (status === 'GRADED' && score !== null && evaluation) {
        if (score < 0 || score > evaluation.maxScore) {
          errors.push({
            field: 'note',
            message: `Note hors bornes (0 à ${evaluation.maxScore})`,
          })
        }
      }
    }

    const remark = cleanText(row.remark) || null
    if (remark && remark.length > 300) {
      errors.push({ field: 'remark', message: 'Appréciation trop longue (300 max)' })
    }

    const normalized: NormalizedGradeRow = {
      evaluationId,
      enrollmentId,
      matricule,
      status,
      score,
      remark,
    }

    evaluated.push({
      rowNumber,
      status: errors.length === 0 ? 'VALID' : 'ERROR',
      data: errors.length === 0 ? normalized : { ...row, matricule },
      errors,
    })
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
