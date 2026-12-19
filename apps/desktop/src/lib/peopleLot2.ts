// Règles pures pour les écrans Lot 2 (Personnes : tuteurs, enseignants, candidatures, sorties, import CSV).
import type { Tone } from '@epe/ui'

export type EmploymentType = 'PERMANENT' | 'CONTRACT' | 'VACATAIRE'
export type GuardianRelationship = 'FATHER' | 'MOTHER' | 'TUTOR' | 'OTHER'
export type ApplicantStatus = 'APPLIED' | 'WAITLISTED' | 'ADMITTED' | 'REJECTED' | 'WITHDRAWN'
export type StudentExitReason = 'TRANSFER' | 'WITHDRAWAL' | 'GRADUATION' | 'EXCLUSION' | 'OTHER'
export type PeopleImportKind = 'STUDENTS' | 'TEACHERS' | 'GUARDIANS'
export type ImportStatus = 'PREVIEW' | 'APPLIED' | 'CANCELED'

export const EMPLOYMENT_TYPE_LABEL: Record<EmploymentType, string> = {
  PERMANENT: 'Titulaire',
  CONTRACT: 'Contractuel',
  VACATAIRE: 'Vacataire',
}

export const GUARDIAN_RELATIONSHIP_LABEL: Record<GuardianRelationship, string> = {
  FATHER: 'Père',
  MOTHER: 'Mère',
  TUTOR: 'Tuteur',
  OTHER: 'Autre',
}

export const APPLICANT_STATUS_LABEL: Record<ApplicantStatus, string> = {
  APPLIED: 'Déposée',
  WAITLISTED: 'Liste d’attente',
  ADMITTED: 'Admis',
  REJECTED: 'Refusée',
  WITHDRAWN: 'Retirée',
}

export const APPLICANT_STATUS_TONE: Record<ApplicantStatus, Tone> = {
  APPLIED: 'accent',
  WAITLISTED: 'warning',
  ADMITTED: 'success',
  REJECTED: 'danger',
  WITHDRAWN: 'neutral',
}

export const STUDENT_EXIT_REASON_LABEL: Record<StudentExitReason, string> = {
  TRANSFER: 'Transfert',
  WITHDRAWAL: 'Retrait / Abandon',
  GRADUATION: 'Fin de cycle',
  EXCLUSION: 'Exclusion',
  OTHER: 'Autre',
}

export const IMPORT_KIND_LABEL: Record<PeopleImportKind, string> = {
  STUDENTS: 'Élèves',
  TEACHERS: 'Enseignants',
  GUARDIANS: 'Tuteurs',
}

export const IMPORT_STATUS_LABEL: Record<ImportStatus, string> = {
  PREVIEW: 'En attente',
  APPLIED: 'Appliqué',
  CANCELED: 'Annulé',
}

export const IMPORT_STATUS_TONE: Record<ImportStatus, Tone> = {
  PREVIEW: 'warning',
  APPLIED: 'success',
  CANCELED: 'neutral',
}

const CSV_TEMPLATES: Record<PeopleImportKind, string> = {
  STUDENTS: 'lastName;firstName;sex;dateOfBirth;birthPlace\nMENSAH;Ama;F;2014-05-12;Lomé\nKODJO;Koffi;M;2013-09-20;Kara\n',
  TEACHERS: 'lastName;firstName;hireDate;employmentType\nTCHALLA;Yao;2024-09-01;PERMANENT\nSOSSOU;Afi;2025-01-15;CONTRACT\n',
  GUARDIANS: 'lastName;firstName;occupation\nAMOUZOU;Kossi;Commerçant\nLAWSON;Adjo;Infirmière\n',
}

export function csvTemplateFor(kind: PeopleImportKind): string {
  return CSV_TEMPLATES[kind]
}

const HEADER_ALIASES: Record<string, string> = {
  firstname: 'firstName',
  prenom: 'firstName',
  prenoms: 'firstName',
  lastname: 'lastName',
  nom: 'lastName',
  sex: 'sex',
  sexe: 'sex',
  dateofbirth: 'dateOfBirth',
  datenaissance: 'dateOfBirth',
  datedenaissance: 'dateOfBirth',
  naissance: 'dateOfBirth',
  birthplace: 'birthPlace',
  lieunaissance: 'birthPlace',
  lieudenaissance: 'birthPlace',
  hiredate: 'hireDate',
  dateembauche: 'hireDate',
  datedembauche: 'hireDate',
  employmenttype: 'employmentType',
  contrat: 'employmentType',
  typedecontrat: 'employmentType',
  occupation: 'occupation',
  profession: 'occupation',
}

function normalizeHeader(raw: string): string {
  const key = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
  return HEADER_ALIASES[key] ?? raw.trim()
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        current += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === delimiter) {
      cells.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  cells.push(current.trim())
  return cells
}

/**
 * Parse un texte CSV (séparateur `,` ou `;`, BOM UTF-8 toléré, en-têtes FR ou EN)
 * en objets prêts pour `previewImportBatchAction`.
 */
export function parseCsvToRows(text: string): Record<string, string>[] {
  const cleaned = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const lines = cleaned.split('\n').filter((line) => line.trim().length > 0)
  if (lines.length < 2) return []

  const headerLine = lines[0]!
  const delimiter = headerLine.split(';').length >= headerLine.split(',').length ? ';' : ','
  const headers = splitCsvLine(headerLine, delimiter).map(normalizeHeader)

  const rows: Record<string, string>[] = []
  for (let i = 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i]!, delimiter)
    const row: Record<string, string> = {}
    for (let col = 0; col < headers.length; col++) {
      const header = headers[col]
      if (!header) continue
      const val = cells[col] ?? ''
      if (val !== '') row[header] = val
    }
    if (Object.keys(row).length > 0) rows.push(row)
  }
  return rows
}
