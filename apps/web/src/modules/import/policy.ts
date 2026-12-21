// Règles pures de validation / normalisation des lignes d'import (dry-run, testables sans DB).
import { BIRTH_PLACE_MAX_LENGTH } from '../../services/student/policy.ts'

export const MAX_STUDENT_IMPORT_ROWS = 500
export const MATRICULE_MAX_LENGTH = 40
export const NATIONAL_ID_MAX_LENGTH = 60
export const CLASSROOM_NAME_MAX_LENGTH = 100
export const GUARDIAN_PHONE_MAX_LENGTH = 30

export type PeopleImportKind = 'STUDENTS' | 'TEACHERS' | 'GUARDIANS'
export type SupportedImportKind = PeopleImportKind | 'GRADES'

export type GuardianRelationship = 'FATHER' | 'MOTHER' | 'TUTOR' | 'OTHER'

export type NormalizedGradeRow = {
  evaluationId: string
  enrollmentId: string
  matricule: string
  status: 'GRADED' | 'ABSENT' | 'EXCUSED' | 'NOT_GRADED'
  score: number | null
  remark: string | null
}

export type ImportFieldError = { field: string; message: string }

export type NormalizedStudentGuardian = {
  firstName: string
  lastName: string
  phone: string
  relationship: GuardianRelationship
}

export type NormalizedStudentRow = {
  firstName: string
  lastName: string
  matricule: string | null
  sex: 'MALE' | 'FEMALE' | null
  dateOfBirth: string | null
  birthPlace: string | null
  nationalId: string | null
  classroomName: string | null
  guardian: NormalizedStudentGuardian | null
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
const FR_DATE = /^(\d{2})\/(\d{2})\/(\d{4})$/
const EMPLOYMENT_SET = new Set(['PERMANENT', 'CONTRACT', 'VACATAIRE'])

function cleanText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : typeof value === 'number' && Number.isFinite(value) ? String(value) : ''
}

function parseSex(raw: unknown): { value: 'MALE' | 'FEMALE' | null; error?: string } {
  const text = cleanText(raw).toUpperCase()
  if (!text) return { value: null }
  if (text === 'M' || text === 'MALE' || text === 'H' || text === 'HOMME' || text === 'MASCULIN' || text === 'GARCON' || text === 'GARÇON') {
    return { value: 'MALE' }
  }
  if (text === 'F' || text === 'FEMALE' || text === 'FEMME' || text === 'FEMININ' || text === 'FÉMININ' || text === 'FILLE') {
    return { value: 'FEMALE' }
  }
  return { value: null, error: 'Sexe invalide (M ou F attendu)' }
}

function parseDate(raw: unknown, fieldLabel: string): { value: string | null; error?: string } {
  const text = cleanText(raw)
  if (!text) return { value: null }

  let iso = text
  const frMatch = FR_DATE.exec(text)
  if (frMatch) {
    iso = `${frMatch[3]}-${frMatch[2]}-${frMatch[1]}`
  } else if (!ISO_DATE.test(text)) {
    return { value: null, error: `La date « ${text} » est invalide. Format attendu : 31/01/2012 ou 2012-01-31.` }
  }

  const parsed = new Date(`${iso}T00:00:00.000Z`)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== iso) {
    return { value: null, error: `La date « ${text} » n’existe pas (${fieldLabel}).` }
  }
  return { value: iso }
}

function parseRelationship(raw: unknown): { value: GuardianRelationship; error?: string } {
  const text = cleanText(raw)
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  if (!text) return { value: 'TUTOR' }
  if (text === 'FATHER' || text === 'PERE' || text === 'PAPA') return { value: 'FATHER' }
  if (text === 'MOTHER' || text === 'MERE' || text === 'MAMAN') return { value: 'MOTHER' }
  if (text === 'TUTOR' || text === 'TUTEUR' || text === 'TUTRICE' || text === 'RESPONSABLE') return { value: 'TUTOR' }
  if (text === 'OTHER' || text === 'AUTRE' || text === 'ONCLE' || text === 'TANTE' || text === 'FRERE' || text === 'SOEUR') {
    return { value: 'OTHER' }
  }
  return { value: 'TUTOR', error: 'Lien tuteur non reconnu (Père, Mère, Tuteur ou Autre attendu)' }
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

export type StudentImportValidationOptions = {
  /** Noms de classes existantes de l'année courante (en minuscules normalisées) pour vérifier `classroomName`. */
  knownClassroomNames?: ReadonlySet<string>
}

export function normalizeClassroomKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function validateImportRows(
  kind: PeopleImportKind,
  rawRows: readonly Record<string, unknown>[],
  options: StudentImportValidationOptions = {},
) {
  const evaluated: EvaluatedImportRow[] = []

  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i] ?? {}
    const rowNumber = i + 1
    const errors: ImportFieldError[] = []
    const { firstName, lastName } = validateName(row, errors)

    if (kind === 'STUDENTS') {
      const matricule = cleanText(row.matricule) || null
      if (matricule && matricule.length > MATRICULE_MAX_LENGTH) {
        errors.push({ field: 'matricule', message: `Matricule trop long (${MATRICULE_MAX_LENGTH} max)` })
      }

      const sex = parseSex(row.sex)
      if (sex.error) errors.push({ field: 'sex', message: sex.error })

      const dob = parseDate(row.dateOfBirth, 'Date de naissance')
      if (dob.error) errors.push({ field: 'dateOfBirth', message: dob.error })

      const birthPlace = cleanText(row.birthPlace) || null
      if (birthPlace && birthPlace.length > BIRTH_PLACE_MAX_LENGTH) {
        errors.push({ field: 'birthPlace', message: `Lieu de naissance trop long (${BIRTH_PLACE_MAX_LENGTH} max)` })
      }

      const nationalId = cleanText(row.nationalId) || null
      if (nationalId && nationalId.length > NATIONAL_ID_MAX_LENGTH) {
        errors.push({ field: 'nationalId', message: `Identifiant national trop long (${NATIONAL_ID_MAX_LENGTH} max)` })
      }

      const classroomName = cleanText(row.classroomName) || null
      if (classroomName && classroomName.length > CLASSROOM_NAME_MAX_LENGTH) {
        errors.push({ field: 'classroomName', message: `Nom de classe trop long (${CLASSROOM_NAME_MAX_LENGTH} max)` })
      } else if (
        classroomName &&
        options.knownClassroomNames &&
        options.knownClassroomNames.size > 0 &&
        !options.knownClassroomNames.has(normalizeClassroomKey(classroomName))
      ) {
        errors.push({
          field: 'classroomName',
          message: `Classe « ${classroomName} » introuvable dans l’année en cours`,
        })
      }

      const guardianLastName = cleanText(row.guardianLastName)
      const guardianFirstName = cleanText(row.guardianFirstName)
      const guardianPhone = cleanText(row.guardianPhone)
      const guardianRelRaw = cleanText(row.guardianRelationship)
      const hasAnyGuardian = Boolean(guardianLastName || guardianFirstName || guardianPhone || guardianRelRaw)

      let guardian: NormalizedStudentGuardian | null = null
      if (hasAnyGuardian) {
        if (!guardianPhone) {
          errors.push({ field: 'guardianPhone', message: 'Téléphone du tuteur obligatoire dès qu’un tuteur est renseigné' })
        } else if (guardianPhone.length > GUARDIAN_PHONE_MAX_LENGTH) {
          errors.push({ field: 'guardianPhone', message: `Téléphone du tuteur trop long (${GUARDIAN_PHONE_MAX_LENGTH} max)` })
        }
        if (!guardianLastName) {
          errors.push({ field: 'guardianLastName', message: 'Nom du tuteur requis' })
        } else if (guardianLastName.length > 100) {
          errors.push({ field: 'guardianLastName', message: 'Nom du tuteur trop long (100 max)' })
        }
        if (!guardianFirstName) {
          errors.push({ field: 'guardianFirstName', message: 'Prénom du tuteur requis' })
        } else if (guardianFirstName.length > 100) {
          errors.push({ field: 'guardianFirstName', message: 'Prénom du tuteur trop long (100 max)' })
        }
        const rel = parseRelationship(guardianRelRaw)
        if (rel.error) {
          errors.push({ field: 'guardianRelationship', message: rel.error })
        }
        if (guardianLastName && guardianFirstName && guardianPhone && !rel.error) {
          guardian = {
            firstName: guardianFirstName,
            lastName: guardianLastName,
            phone: guardianPhone,
            relationship: rel.value,
          }
        }
      }

      const normalized: NormalizedStudentRow = {
        firstName,
        lastName,
        matricule,
        sex: sex.value,
        dateOfBirth: dob.value,
        birthPlace,
        nationalId,
        classroomName,
        guardian,
      }
      evaluated.push({
        rowNumber,
        status: errors.length === 0 ? 'VALID' : 'ERROR',
        data: errors.length === 0 ? normalized : row,
        errors,
      })
    } else if (kind === 'TEACHERS') {
      const hireDate = parseDate(row.hireDate, 'Date d’embauche')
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
