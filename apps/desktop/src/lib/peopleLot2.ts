// Règles pures pour les écrans Lot 2 (Personnes : tuteurs, enseignants, candidatures, sorties, import CSV/Excel).
import type { Tone } from '@epe/ui'
import { parseXlsxBuffer, type RawTable } from './xlsxReader'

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
  STUDENTS:
    'Nom;Prénom;Matricule;Sexe;Date de naissance;Lieu de naissance;Identifiant national;Classe;Nom tuteur;Prénom tuteur;Téléphone tuteur;Lien tuteur\n' +
    'MENSAH;Ama;;F;2014-05-12;Lomé;;6e A;MENSAH;Kossi;90112233;Père\n' +
    'KODJO;Koffi;2025-0042;M;2013-09-20;Kara;;6e A;KODJO;Afi;91223344;Mère\n' +
    'MENSAH;Yao;;M;2016-03-04;Lomé;;CE2;MENSAH;Kossi;90112233;Père\n',
  TEACHERS: 'lastName;firstName;hireDate;employmentType\nTCHALLA;Yao;2024-09-01;PERMANENT\nSOSSOU;Afi;2025-01-15;CONTRACT\n',
  GUARDIANS: 'lastName;firstName;occupation\nAMOUZOU;Kossi;Commerçant\nLAWSON;Adjo;Infirmière\n',
}

export function csvTemplateFor(kind: PeopleImportKind): string {
  return CSV_TEMPLATES[kind]
}

export const HEADER_ALIASES: Record<string, string> = {
  firstname: 'firstName',
  prenom: 'firstName',
  prenoms: 'firstName',
  prenomeleve: 'firstName',
  lastname: 'lastName',
  nom: 'lastName',
  nomeleve: 'lastName',
  nomdefamille: 'lastName',
  matricule: 'matricule',
  nummatricule: 'matricule',
  numeromatricule: 'matricule',
  codeeleve: 'matricule',
  sex: 'sex',
  sexe: 'sex',
  genre: 'sex',
  dateofbirth: 'dateOfBirth',
  datenaissance: 'dateOfBirth',
  datedenaissance: 'dateOfBirth',
  naissance: 'dateOfBirth',
  nele: 'dateOfBirth',
  birthplace: 'birthPlace',
  lieunaissance: 'birthPlace',
  lieudenaissance: 'birthPlace',
  nationalid: 'nationalId',
  identifiantnational: 'nationalId',
  idnational: 'nationalId',
  numeroexamen: 'nationalId',
  classroomname: 'classroomName',
  classroom: 'classroomName',
  classe: 'classroomName',
  nomclasse: 'classroomName',
  guardianlastname: 'guardianLastName',
  nomtuteur: 'guardianLastName',
  nomparent: 'guardianLastName',
  tuteurnom: 'guardianLastName',
  guardianfirstname: 'guardianFirstName',
  prenomtuteur: 'guardianFirstName',
  prenomparent: 'guardianFirstName',
  tuteurprenom: 'guardianFirstName',
  guardianphone: 'guardianPhone',
  telephonetuteur: 'guardianPhone',
  teltuteur: 'guardianPhone',
  telephoneparent: 'guardianPhone',
  telephone: 'guardianPhone',
  contacttuteur: 'guardianPhone',
  guardianrelationship: 'guardianRelationship',
  lientuteur: 'guardianRelationship',
  lienparent: 'guardianRelationship',
  lien: 'guardianRelationship',
  parente: 'guardianRelationship',
  hiredate: 'hireDate',
  dateembauche: 'hireDate',
  datedembauche: 'hireDate',
  employmenttype: 'employmentType',
  contrat: 'employmentType',
  typedecontrat: 'employmentType',
  occupation: 'occupation',
  profession: 'occupation',
}

export function normalizeHeaderKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
}

function normalizeHeader(raw: string): string {
  const key = normalizeHeaderKey(raw)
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
 * Extrait les en-têtes bruts et les lignes brutes d'un texte CSV (`;` ou `,`, BOM UTF-8 toléré)
 * sans perdre les colonnes non reconnues (pour l'étape de correspondance des colonnes).
 */
export function parseRawCsvTable(text: string): RawTable {
  const cleaned = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const lines = cleaned.split('\n').filter((line) => line.trim().length > 0)
  if (lines.length === 0) return { headers: [], rows: [] }

  const headerLine = lines[0]!
  const delimiter = headerLine.split(';').length >= headerLine.split(',').length ? ';' : ','
  const headers = splitCsvLine(headerLine, delimiter).map((h) => h.trim())

  const rows: string[][] = []
  for (let i = 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i]!, delimiter)
    const normalized = headers.map((_, col) => (cells[col] ?? '').trim())
    if (normalized.some((cell) => cell.length > 0)) {
      rows.push(normalized)
    }
  }
  return { headers, rows }
}

/**
 * Parse un texte CSV (séparateur `,` ou `;`, BOM UTF-8 toléré, en-têtes FR ou EN)
 * en objets prêts pour `previewImportBatchAction`.
 */
export function parseCsvToRows(text: string): Record<string, string>[] {
  const { headers: rawHeaders, rows: rawRows } = parseRawCsvTable(text)
  if (rawHeaders.length === 0 || rawRows.length === 0) return []
  const headers = rawHeaders.map(normalizeHeader)

  const rows: Record<string, string>[] = []
  for (const cells of rawRows) {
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

/** Lit un fichier `.csv` ou `.xlsx` en table brute `{ headers, rows, format }`. */
export async function parseSpreadsheetFile(file: File): Promise<RawTable & { format: 'CSV' | 'XLSX' }> {
  const lower = file.name.toLowerCase()
  if (lower.endsWith('.xlsx')) {
    const table = await parseXlsxBuffer(await file.arrayBuffer())
    return { ...table, format: 'XLSX' }
  }
  if (lower.endsWith('.xls')) {
    throw new Error('Le format ancien .xls n’est pas pris en charge : enregistrez le fichier en .xlsx ou .csv.')
  }
  const table = parseRawCsvTable(await file.text())
  return { ...table, format: 'CSV' }
}
