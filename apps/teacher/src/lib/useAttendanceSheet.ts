// État de la feuille d'appel : tout est lu et écrit dans la base locale ; la synchro tourne à part.
import {
  buildLocalDatabaseName,
  countPendingOutboxOperations,
  getLocalAttendanceRows,
  getLocalRosterSlots,
  recordAttendanceLocally,
  synchronizeAttendance,
  type ApiFetch,
  type AttendanceStatus,
  type LocalAttendanceRow,
  type LocalDatabase,
  type LocalRosterSlot,
} from '@epe/local-db'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { AttendanceSyncState } from './attendanceSheet'
import { openTauriLocalDatabase } from './tauriLocalDatabase'

const SYNC_INTERVAL_MS = 15_000

type Options = { userId: string; schoolId: string; date: string; dayOfWeek: number; apiFetch: ApiFetch }

export function useAttendanceSheet({ userId, schoolId, date, dayOfWeek, apiFetch }: Options) {
  const [db, setDb] = useState<LocalDatabase | null>(null)
  const [slots, setSlots] = useState<LocalRosterSlot[]>([])
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null)
  const [rows, setRows] = useState<LocalAttendanceRow[]>([])
  const [sync, setSync] = useState<AttendanceSyncState>({ pending: 0, syncedAt: null, error: null })
  const [databaseError, setDatabaseError] = useState<string | null>(null)
  // Incrémenté après chaque écriture locale ou synchro : relit la base
  const [revision, setRevision] = useState(0)
  const syncing = useRef(false)
  const syncAgain = useRef(false)

  const slotId = slots.find((slot) => slot.id === selectedSlotId)?.id ?? slots[0]?.id ?? null

  useEffect(() => {
    let cancelled = false
    openTauriLocalDatabase(buildLocalDatabaseName(userId, schoolId)).then(
      (opened) => !cancelled && setDb(opened),
      (error) => !cancelled && setDatabaseError(String(error)),
    )
    return () => {
      cancelled = true
    }
  }, [userId, schoolId])

  const synchronize = useCallback(async () => {
    if (!db) return
    // Une saisie faite pendant un envoi relance un cycle à la fin
    if (syncing.current) {
      syncAgain.current = true
      return
    }
    syncing.current = true
    try {
      do {
        syncAgain.current = false
        try {
          await synchronizeAttendance(db, apiFetch, schoolId, date)
          const pending = await countPendingOutboxOperations(db)
          setSync({ pending, syncedAt: new Date(), error: null })
        } catch (error) {
          console.warn(error)
          const pending = await countPendingOutboxOperations(db)
          setSync((current) => ({ ...current, pending, error: 'Synchro impossible' }))
        }
        setRevision((n) => n + 1)
      } while (syncAgain.current)
    } finally {
      syncing.current = false
    }
  }, [db, apiFetch, schoolId, date])

  useEffect(() => {
    synchronize()
    const timer = setInterval(synchronize, SYNC_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [synchronize])

  useEffect(() => {
    if (!db) return
    let cancelled = false
    Promise.all([
      getLocalRosterSlots(db, dayOfWeek),
      slotId ? getLocalAttendanceRows(db, slotId, date) : Promise.resolve([]),
      countPendingOutboxOperations(db),
    ]).then(
      ([nextSlots, nextRows, pending]) => {
        if (cancelled) return
        setSlots(nextSlots)
        setRows(nextRows)
        setSync((current) => ({ ...current, pending }))
      },
      (error) => !cancelled && setDatabaseError(String(error)),
    )
    return () => {
      cancelled = true
    }
  }, [db, slotId, date, dayOfWeek, revision])

  async function markAttendance(enrollmentId: string, status: AttendanceStatus) {
    if (!db || !slotId) return
    try {
      await recordAttendanceLocally(db, { enrollmentId, slotId, date, status })
    } catch (error) {
      return setDatabaseError(String(error))
    }
    setRevision((n) => n + 1)
    synchronize()
  }

  return { slots, slotId, selectSlot: setSelectedSlotId, rows, sync, databaseError, markAttendance, synchronize }
}
