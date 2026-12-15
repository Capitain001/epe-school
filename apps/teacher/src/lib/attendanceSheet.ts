// Règles d'affichage de la feuille d'appel (pures, testées).
import type { AttendanceStatus, LocalRosterSlot } from '@epe/local-db'

export const ATTENDANCE_STATUS_CHOICES: { status: AttendanceStatus; label: string }[] = [
  { status: 'PRESENT', label: 'Présent' },
  { status: 'ABSENT', label: 'Absent' },
  { status: 'LATE', label: 'Retard' },
  { status: 'EXCUSED', label: 'Excusé' },
]

/** Date de l'appareil au format YYYY-MM-DD (et non la date UTC). */
export function formatLocalDate(now: Date) {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

/** 1 = lundi … 7 = dimanche, comme côté serveur. */
export function getLocalIsoDayOfWeek(now: Date) {
  return now.getDay() || 7
}

export function formatRosterSlotLabel({ startTime, endTime, classroomName, subjectName }: LocalRosterSlot) {
  return `${startTime}–${endTime} · ${classroomName} · ${subjectName}`
}

export type AttendanceSyncState = { pending: number; syncedAt: Date | null; error: string | null }

export function describeAttendanceSyncState({ pending, syncedAt, error }: AttendanceSyncState) {
  const parts: string[] = []
  if (error) parts.push(error)
  if (pending > 0) parts.push(`${pending} en attente d’envoi`)
  if (!error && pending === 0 && syncedAt) {
    parts.push(`Synchronisé à ${syncedAt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`)
  }
  return parts.join(' · ')
}
