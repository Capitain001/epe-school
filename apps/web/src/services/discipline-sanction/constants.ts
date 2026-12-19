import type { SanctionType } from '@/generated/prisma/client'

export const SANCTION_TYPES = [
  'WARNING',
  'DETENTION',
  'WRITTEN_WARNING',
  'BLAME',
  'TEMPORARY_EXCLUSION',
  'PERMANENT_EXCLUSION',
] as const satisfies readonly SanctionType[]

export const SANCTION_TYPE_LABELS: Record<SanctionType, string> = {
  WARNING: 'Avertissement oral',
  DETENTION: 'Retenue',
  WRITTEN_WARNING: 'Avertissement écrit',
  BLAME: 'Blâme',
  TEMPORARY_EXCLUSION: 'Exclusion temporaire',
  PERMANENT_EXCLUSION: 'Exclusion définitive',
}
