// Règles pures pour les onglets Lot 3 (grille horaire, exceptions, justifications, cahier de textes).
import type { Tone } from '@epe/ui'

export type SlotExceptionKind = 'CANCELED' | 'SUBSTITUTED' | 'MOVED'
export type JustificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export const SLOT_EXCEPTION_KIND_LABEL: Record<SlotExceptionKind, string> = {
  CANCELED: 'Annulé',
  SUBSTITUTED: 'Remplacé',
  MOVED: 'Déplacé',
}

export const SLOT_EXCEPTION_KIND_TONE: Record<SlotExceptionKind, Tone> = {
  CANCELED: 'danger',
  SUBSTITUTED: 'warning',
  MOVED: 'accent',
}

export const JUSTIFICATION_STATUS_LABEL: Record<JustificationStatus, string> = {
  PENDING: 'En attente',
  APPROVED: 'Approuvée',
  REJECTED: 'Refusée',
}

export const JUSTIFICATION_STATUS_TONE: Record<JustificationStatus, Tone> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
}

export type TimePeriodPreset = {
  label: string
  order: number
  startTime: string
  endTime: string
  isBreak: boolean
}

/** Grille horaire type (primaire / secondaire) applicable en un clic sur une école neuve. */
export const STANDARD_TIME_PERIODS: readonly TimePeriodPreset[] = [
  { label: 'M1', order: 1, startTime: '07:30', endTime: '08:25', isBreak: false },
  { label: 'M2', order: 2, startTime: '08:25', endTime: '09:20', isBreak: false },
  { label: 'Récréation', order: 3, startTime: '09:20', endTime: '09:40', isBreak: true },
  { label: 'M3', order: 4, startTime: '09:40', endTime: '10:35', isBreak: false },
  { label: 'M4', order: 5, startTime: '10:35', endTime: '11:30', isBreak: false },
  { label: 'S1', order: 6, startTime: '15:00', endTime: '15:55', isBreak: false },
  { label: 'S2', order: 7, startTime: '15:55', endTime: '16:50', isBreak: false },
]

export function nextPeriodOrder(existing: readonly { order: number }[]): number {
  if (existing.length === 0) return 1
  return Math.max(...existing.map((p) => p.order)) + 1
}
