// Règles pures des pièces jointes (testables sans navigateur) : taille affichée, contrôle avant envoi, adresses.
// Aucune construction d'URL ni de logique dans le JSX. Le serveur revérifie tout d'après les octets.
import { DOCUMENT_ACCEPTED_EXTENSIONS, DOCUMENT_MAX_BYTES, type AttachableResourceType, type DocumentType } from '@epe/types'

/** « 850 o », « 12 Ko », « 1,4 Mo » (séparateur français). */
export function formatDocumentSize(bytes: number) {
  if (bytes < 1024) return `${bytes} o`
  const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })
  if (bytes < 1024 * 1024) return `${number.format(bytes / 1024)} Ko`
  return `${number.format(bytes / 1024 / 1024)} Mo`
}

/** Valeur de l'attribut `accept` du sélecteur de fichier. */
export const DOCUMENT_FILE_ACCEPT = DOCUMENT_ACCEPTED_EXTENSIONS.map((extension) => `.${extension}`).join(',')

/** Message d'erreur, ou null si le fichier peut partir (contrôle de confort : le serveur décide). */
export function validateDocumentFileBeforeUpload(file: { name: string; size: number }) {
  if (file.size === 0) return 'Ce fichier est vide.'
  if (file.size > DOCUMENT_MAX_BYTES) return `Ce fichier dépasse ${formatDocumentSize(DOCUMENT_MAX_BYTES)} (${formatDocumentSize(file.size)}).`
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (!file.name.includes('.') || !(DOCUMENT_ACCEPTED_EXTENSIONS as readonly string[]).includes(extension)) return 'Format non pris en charge : PDF, JPEG, PNG ou Word.'
  return null
}

const base = (hubUrl: string) => hubUrl.replace(/\/+$/, '')

/** Envoi : POST multipart. */
export const buildDocumentUploadPath = (hubUrl: string) => `${base(hubUrl)}/api/documents`

/** Téléchargement par identifiant (jamais par chemin : le client ne connaît pas l'emplacement du fichier). */
export const buildDocumentDownloadPath = (hubUrl: string, documentId: string) => `${base(hubUrl)}/api/documents/${encodeURIComponent(documentId)}`

/** Champs du formulaire d'envoi. */
export function buildDocumentUploadFields(resourceType: AttachableResourceType, resourceId: string, type: DocumentType) {
  return { resourceType, resourceId, type }
}

/** Nom proposé à l'enregistrement : celui affiché, sans séparateur de chemin. */
export function downloadFileName(name: string) {
  return name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim() || 'document'
}

export type DocumentFileKind = 'pdf' | 'image' | 'word' | 'other'

/** Extension en minuscules sans le point (ou chaîne vide si absente). */
export function getDocumentExtension(name: string): string {
  const clean = name.trim()
  const dot = clean.lastIndexOf('.')
  if (dot <= 0 || dot === clean.length - 1) return ''
  return clean.slice(dot + 1).toLowerCase()
}

/** Famille visuelle d'un fichier d'après son extension (icône dédiée). */
export function getDocumentKind(name: string): DocumentFileKind {
  const ext = getDocumentExtension(name)
  if (ext === 'pdf') return 'pdf'
  if (ext === 'jpg' || ext === 'jpeg' || ext === 'png' || ext === 'webp' || ext === 'gif') return 'image'
  if (ext === 'doc' || ext === 'docx') return 'word'
  return 'other'
}

export const DOCUMENT_TYPE_LABEL: Record<DocumentType, string> = {
  GENERAL: 'Général',
  PROFILE: 'Dossier',
  PEDAGOGY: 'Pédagogie',
  FINANCE: 'Finances',
  MEDICAL: 'Médical',
  DISCIPLINE: 'Discipline',
}

/** Regroupe par titre (sans tenir compte de la casse) : les pièces sans titre d'abord, puis les titres par ordre alphabétique. */
export function groupDocumentsByTitle<T extends { title: string | null }>(rows: readonly T[]) {
  const groups = new Map<string, { key: string; title: string | null; rows: T[] }>()
  for (const row of rows) {
    const key = row.title?.toLocaleLowerCase('fr') ?? ''
    const group = groups.get(key) ?? { key, title: row.title, rows: [] }
    group.rows.push(row)
    groups.set(key, group)
  }
  return [...groups.values()].sort((a, b) => a.key.localeCompare(b.key, 'fr'))
}
