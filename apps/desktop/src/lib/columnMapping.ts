// Correspondance des colonnes d'import élèves (fonctions pures, testables sans UI).
// Propose un mapping automatique par alias, signale toute colonne inconnue (jamais ignorée en silence)
// et empêche d'avancer tant que Nom ou Prénom n'est pas associé.
import { HEADER_ALIASES, normalizeHeaderKey } from './peopleLot2'

export const STUDENT_IMPORT_FIELDS = [
  { key: 'lastName', label: 'Nom', required: true },
  { key: 'firstName', label: 'Prénom', required: true },
  { key: 'matricule', label: 'Matricule', required: false },
  { key: 'sex', label: 'Sexe (M/F)', required: false },
  { key: 'dateOfBirth', label: 'Date de naissance', required: false },
  { key: 'birthPlace', label: 'Lieu de naissance', required: false },
  { key: 'nationalId', label: 'Identifiant national', required: false },
  { key: 'classroomName', label: 'Classe (préparation)', required: false },
  { key: 'guardianLastName', label: 'Nom du tuteur', required: false },
  { key: 'guardianFirstName', label: 'Prénom du tuteur', required: false },
  { key: 'guardianPhone', label: 'Téléphone du tuteur', required: false },
  { key: 'guardianRelationship', label: 'Lien du tuteur', required: false },
] as const

export type StudentImportFieldKey = (typeof STUDENT_IMPORT_FIELDS)[number]['key']
export type MappedTarget = StudentImportFieldKey | '__ignore__'

const VALID_STUDENT_KEYS = new Set<string>(STUDENT_IMPORT_FIELDS.map((f) => f.key))

export type ColumnMappingEntry = {
  columnIndex: number
  sourceHeader: string
  target: MappedTarget
  /** Vrai si l'en-tête source n'a été reconnu par aucun alias élève au chargement. */
  unrecognized: boolean
}

export type ColumnMappingAnalysis = {
  entries: ColumnMappingEntry[]
  unrecognizedHeaders: string[]
  missingRequired: StudentImportFieldKey[]
  duplicateTargets: StudentImportFieldKey[]
  canProceed: boolean
}

/** Propose la correspondance initiale pour chaque colonne du fichier importé. */
export function buildColumnMapping(headers: readonly string[]): ColumnMappingEntry[] {
  const usedTargets = new Set<StudentImportFieldKey>()

  return headers.map((header, columnIndex) => {
    const normalized = normalizeHeaderKey(header)
    const candidate = HEADER_ALIASES[normalized]
    if (candidate && VALID_STUDENT_KEYS.has(candidate)) {
      const key = candidate as StudentImportFieldKey
      if (!usedTargets.has(key)) {
        usedTargets.add(key)
        return { columnIndex, sourceHeader: header, target: key, unrecognized: false }
      }
    }
    return { columnIndex, sourceHeader: header, target: '__ignore__', unrecognized: true }
  })
}

/** Analyse l'état courant du mapping (colonnes ignorées non reconnues, obligatoires manquants, doublons de cible). */
export function analyzeColumnMapping(entries: readonly ColumnMappingEntry[]): ColumnMappingAnalysis {
  const counts = new Map<StudentImportFieldKey, number>()
  const unrecognizedHeaders: string[] = []

  for (const entry of entries) {
    if (entry.target === '__ignore__') {
      if (entry.unrecognized && entry.sourceHeader.trim()) {
        unrecognizedHeaders.push(entry.sourceHeader.trim())
      }
      continue
    }
    counts.set(entry.target, (counts.get(entry.target) ?? 0) + 1)
  }

  const missingRequired: StudentImportFieldKey[] = []
  for (const field of STUDENT_IMPORT_FIELDS) {
    if (field.required && !counts.has(field.key)) {
      missingRequired.push(field.key)
    }
  }

  const duplicateTargets: StudentImportFieldKey[] = []
  for (const [key, count] of counts) {
    if (count > 1) duplicateTargets.push(key)
  }

  return {
    entries: [...entries],
    unrecognizedHeaders,
    missingRequired,
    duplicateTargets,
    canProceed: missingRequired.length === 0 && duplicateTargets.length === 0,
  }
}

/** Transforme les lignes brutes en objets clés-valeurs selon le mapping confirmé par l'utilisateur. */
export function applyColumnMapping(
  rawRows: readonly string[][],
  entries: readonly ColumnMappingEntry[],
): Record<string, string>[] {
  const active = entries.filter((e): e is ColumnMappingEntry & { target: StudentImportFieldKey } => e.target !== '__ignore__')
  const mapped: Record<string, string>[] = []

  for (const cells of rawRows) {
    const obj: Record<string, string> = {}
    for (const col of active) {
      const value = (cells[col.columnIndex] ?? '').trim()
      if (value !== '') obj[col.target] = value
    }
    if (Object.keys(obj).length > 0) mapped.push(obj)
  }
  return mapped
}
