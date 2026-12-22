// Règles pures de transition de statut d'un candidat (testables sans base de données).

export type ApplicantStatusValue = 'APPLIED' | 'WAITLISTED' | 'ADMITTED' | 'REJECTED' | 'WITHDRAWN'
export type MutableApplicantStatus = 'WAITLISTED' | 'REJECTED' | 'WITHDRAWN'

const OPEN_STATUSES: ReadonlySet<ApplicantStatusValue> = new Set(['APPLIED', 'WAITLISTED'])

export function canAdmitApplicant(status: ApplicantStatusValue): { ok: true } | { ok: false; reason: string } {
  if (status === 'ADMITTED') return { ok: false, reason: 'Ce candidat a déjà été admis.' }
  if (!OPEN_STATUSES.has(status)) {
    return { ok: false, reason: 'Impossible d’admettre une candidature clôturée.' }
  }
  return { ok: true }
}

/** Les informations ne se corrigent que tant que la candidature est ouverte (admise : la fiche élève fait foi). */
export function canEditApplicant(status: ApplicantStatusValue): { ok: true } | { ok: false; reason: string } {
  if (status === 'ADMITTED') return { ok: false, reason: 'Candidat déjà admis : modifiez sa fiche élève.' }
  if (!OPEN_STATUSES.has(status)) return { ok: false, reason: 'Cette candidature est clôturée.' }
  return { ok: true }
}

export function canChangeApplicantStatus(
  current: ApplicantStatusValue,
  next: MutableApplicantStatus,
): { ok: true } | { ok: false; reason: string } {
  if (current === 'ADMITTED') {
    return { ok: false, reason: 'Un candidat déjà admis ne peut plus changer de statut.' }
  }
  if (current === next) return { ok: true }
  if (!OPEN_STATUSES.has(current)) {
    return { ok: false, reason: 'Cette candidature est déjà clôturée.' }
  }
  return { ok: true }
}
