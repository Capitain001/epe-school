// Règles pures de publication et révocation de bulletins (testables sans DB).

export type ReportCardStatusValue = 'DRAFT' | 'PUBLISHED' | 'REVOKED'

export function canPublishReportCard(input: {
  isAnnual: boolean
  councilClosed: boolean
  hasPublishedVersion: boolean
}): { ok: true } | { ok: false; reason: string } {
  if (!input.isAnnual && !input.councilClosed) {
    return { ok: false, reason: 'Le conseil de classe doit être clôturé avant de publier le bulletin.' }
  }
  if (input.hasPublishedVersion) {
    return {
      ok: false,
      reason: 'Un bulletin publié existe déjà pour cette période : révoquez-le d’abord pour publier une nouvelle version.',
    }
  }
  return { ok: true }
}

export function canRevokeReportCard(
  status: ReportCardStatusValue,
): { ok: true } | { ok: false; reason: string } {
  if (status !== 'PUBLISHED') {
    return { ok: false, reason: 'Seul un bulletin publié peut être révoqué.' }
  }
  return { ok: true }
}

export function nextReportCardVersion(existingVersions: readonly number[]): number {
  if (existingVersions.length === 0) return 1
  return Math.max(...existingVersions) + 1
}
