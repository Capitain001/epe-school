// Clés du stockage de fichiers (fonctions pures, testables sans disque).
// Deux familles de clés relatives, jamais des URL :
//   - resources : schools/<schoolId>/resources/<RESOURCE_TYPE>/<resourceId>/<documentId>.<ext>   (pièces jointes, ligne `Document`)
//   - avatars   : schools/<schoolId>/avatars/<userId>-<version>[.full|.thumb]                     (photos)
//   - report-cards : schools/<schoolId>/report-cards/<reportCardId>-v<version>.pdf               (fichiers produits, enregistrée par T3)
import { parseAvatarPath } from '../../services/user/avatar.policy.ts'

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'

export const DOCUMENT_EXTENSIONS = ['pdf', 'jpg', 'png', 'docx'] as const
export type DocumentExtension = (typeof DOCUMENT_EXTENSIONS)[number]

export const ATTACHABLE_RESOURCE_TYPES = [
  'STUDENT',
  'APPLICANT',
  'PAYMENT',
  'EXPENSE',
  'CLASS_COUNCIL',
  'ANNOUNCEMENT',
  'DISCIPLINE_INCIDENT',
  'ATTENDANCE_JUSTIFICATION',
  'TEACHER',
  'CLASSROOM',
  'USER',
] as const
export type AttachableResourceType = (typeof ATTACHABLE_RESOURCE_TYPES)[number]

const RESOURCE_PATTERN = ATTACHABLE_RESOURCE_TYPES.join('|')
const RESOURCE_KEY = new RegExp(`^schools/(${UUID})/resources/(${RESOURCE_PATTERN})/(${UUID})/(${UUID})\\.(${DOCUMENT_EXTENSIONS.join('|')})$`)
const REPORT_CARD_KEY = new RegExp(`^schools/(${UUID})/report-cards/(${UUID})-v(\\d{1,4})\\.pdf$`)

export type StoredFileKey =
  | { family: 'resources'; schoolId: string; resourceType: AttachableResourceType; resourceId: string; documentId: string; extension: DocumentExtension }
  | { family: 'avatars'; schoolId: string; userId: string; version: number }
  | { family: 'report-cards'; schoolId: string; reportCardId: string; version: number }

export function buildDocumentKey(input: { schoolId: string; resourceType: AttachableResourceType; resourceId: string; documentId: string; extension: DocumentExtension }) {
  return `schools/${input.schoolId}/resources/${input.resourceType}/${input.resourceId}/${input.documentId}.${input.extension}`
}

export function buildReportCardKey(input: { schoolId: string; reportCardId: string; version: number }) {
  return `schools/${input.schoolId}/report-cards/${input.reportCardId}-v${input.version}.pdf`
}

/** Décompose une clé ; null si elle ne respecte pas strictement une famille connue (aucune traversée de dossier possible). */
export function parseStoredFileKey(key: string): StoredFileKey | null {
  const resource = RESOURCE_KEY.exec(key)
  if (resource) {
    return {
      family: 'resources',
      schoolId: resource[1]!,
      resourceType: resource[2] as AttachableResourceType,
      resourceId: resource[3]!,
      documentId: resource[4]!,
      extension: resource[5] as DocumentExtension,
    }
  }
  const reportCard = REPORT_CARD_KEY.exec(key)
  if (reportCard) return { family: 'report-cards', schoolId: reportCard[1]!, reportCardId: reportCard[2]!, version: Number(reportCard[3]) }
  // Avatars : le disque stocke `<chemin>.full` / `<chemin>.thumb`.
  const bare = key.replace(/\.(full|thumb)$/, '')
  const avatar = parseAvatarPath(bare)
  return avatar ? { family: 'avatars', ...avatar } : null
}
