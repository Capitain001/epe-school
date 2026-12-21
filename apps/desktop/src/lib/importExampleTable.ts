// Construit le tableau d'exemple plein écran directement depuis le modèle CSV téléchargeable
// (une seule source de vérité entre l'exemple affiché et le fichier téléchargé).
import { parseRawCsvTable } from './peopleLot2'

export type ImportExampleColumn = {
  header: string
  required: boolean
}

export type ImportExampleTable = {
  columns: ImportExampleColumn[]
  rows: string[][]
}

const REQUIRED_HEADER_KEYS = new Set(['nom', 'lastname', 'prenom', 'prenoms', 'firstname'])

function normalizeKey(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
}

export function buildImportExampleTable(csvTemplate: string): ImportExampleTable {
  const { headers, rows } = parseRawCsvTable(csvTemplate)
  if (headers.length === 0) {
    return { columns: [], rows: [] }
  }
  const columns: ImportExampleColumn[] = headers.map((header) => ({
    header,
    required: REQUIRED_HEADER_KEYS.has(normalizeKey(header)),
  }))
  const normalizedRows = rows.map((row) => headers.map((_, index) => row[index] ?? ''))
  return { columns, rows: normalizedRows }
}
