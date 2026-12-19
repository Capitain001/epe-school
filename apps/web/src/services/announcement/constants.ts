import type { AnnouncementAudience } from '@/generated/prisma/client'

export const ANNOUNCEMENT_AUDIENCES = [
  'ALL_GUARDIANS',
  'ALL_STAFF',
  'CLASSROOM',
  'INDIVIDUAL',
] as const satisfies readonly AnnouncementAudience[]

export const ANNOUNCEMENT_AUDIENCE_LABELS: Record<AnnouncementAudience, string> = {
  ALL_GUARDIANS: 'Tous les tuteurs',
  ALL_STAFF: 'Tout le personnel',
  CLASSROOM: 'Classe',
  INDIVIDUAL: 'Destinataires choisis',
}
