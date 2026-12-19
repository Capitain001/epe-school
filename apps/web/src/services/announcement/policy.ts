// Règles pures pour les annonces & circulaires (alignées sur 70_communication.sql).

export type AnnouncementAudienceValue = 'ALL_GUARDIANS' | 'ALL_STAFF' | 'CLASSROOM' | 'INDIVIDUAL'

export function validateAnnouncementAudience(input: {
  audience: AnnouncementAudienceValue
  classroomId?: string | null
}): { ok: true } | { ok: false; reason: string } {
  if (input.audience === 'CLASSROOM' && !input.classroomId) {
    return { ok: false, reason: 'Une classe est requise pour une annonce ciblée par classe.' }
  }
  if (input.audience !== 'CLASSROOM' && input.classroomId) {
    return { ok: false, reason: 'Ne renseignez pas de classe hors d’une audience « Classe ».' }
  }
  return { ok: true }
}
