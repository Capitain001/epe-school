// Règles pures de validation et révision d'une justification d'absence.

export type JustificationStatusValue = 'PENDING' | 'APPROVED' | 'REJECTED'

export function isValidJustificationRange(fromDate: Date, toDate: Date): boolean {
  return toDate.getTime() >= fromDate.getTime()
}

export function canReviewJustification(
  status: JustificationStatusValue,
): { ok: true } | { ok: false; reason: string } {
  if (status !== 'PENDING') {
    return { ok: false, reason: 'Cette demande de justification a déjà été traitée.' }
  }
  return { ok: true }
}
