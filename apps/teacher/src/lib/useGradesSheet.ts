// État hors ligne des évaluations & notes : lecture/écriture SQLite + synchro en arrière-plan.
import {
  buildLocalDatabaseName,
  countPendingOutboxOperations,
  dismissRejectedGradeOutbox,
  getLocalEvaluations,
  getLocalGradeRows,
  getLocalTeacherClassSubjects,
  getLocalTermsForClassroom,
  recordGradeLocally,
  saveEvaluationLocally,
  synchronizeAttendance,
  type ApiFetch,
  type LocalClassSubjectOption,
  type LocalDatabase,
  type LocalEvaluationItem,
  type LocalGradeRow,
  type LocalTermOption,
  type RecordLocalGradeInput,
  type SaveLocalEvaluationInput,
} from '@epe/local-db'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { AttendanceSyncState } from './attendanceSheet'
import { openTauriLocalDatabase } from './tauriLocalDatabase'

const SYNC_INTERVAL_MS = 15_000

type Options = { userId: string; schoolId: string; apiFetch: ApiFetch }

export function useGradesSheet({ userId, schoolId, apiFetch }: Options) {
  const [db, setDb] = useState<LocalDatabase | null>(null)
  const [classSubjects, setClassSubjects] = useState<LocalClassSubjectOption[]>([])
  const [selectedPairKey, setSelectedPairKey] = useState<string>('')
  const [terms, setTerms] = useState<LocalTermOption[]>([])
  const [evaluations, setEvaluations] = useState<LocalEvaluationItem[]>([])
  const [selectedEvalId, setSelectedEvalId] = useState<string>('')
  const [rows, setRows] = useState<LocalGradeRow[]>([])
  const [sync, setSync] = useState<AttendanceSyncState>({ pending: 0, syncedAt: null, error: null })
  const [error, setError] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)
  const syncing = useRef(false)
  const syncAgain = useRef(false)

  const selectedPair =
    classSubjects.find((p) => `${p.classroomId}:${p.subjectId}` === selectedPairKey) ??
    classSubjects[0] ??
    null
  const selectedEval =
    evaluations.find((e) => e.id === selectedEvalId) ?? evaluations[0] ?? null

  useEffect(() => {
    let cancelled = false
    openTauriLocalDatabase(buildLocalDatabaseName(userId, schoolId)).then(
      (opened) => !cancelled && setDb(opened),
      (err) => !cancelled && setError(String(err)),
    )
    return () => {
      cancelled = true
    }
  }, [userId, schoolId])

  const synchronize = useCallback(async () => {
    if (!db) return
    if (syncing.current) {
      syncAgain.current = true
      return
    }
    syncing.current = true
    try {
      do {
        syncAgain.current = false
        try {
          await synchronizeAttendance(db, apiFetch, schoolId)
          const pending = await countPendingOutboxOperations(db)
          setSync({ pending, syncedAt: new Date(), error: null })
        } catch (err) {
          console.warn(err)
          const pending = await countPendingOutboxOperations(db)
          setSync((current) => ({ ...current, pending, error: 'Synchro impossible' }))
        }
        setRevision((n) => n + 1)
      } while (syncAgain.current)
    } finally {
      syncing.current = false
    }
  }, [db, apiFetch, schoolId])

  useEffect(() => {
    synchronize()
    const timer = setInterval(synchronize, SYNC_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [synchronize])

  useEffect(() => {
    if (!db) return
    let cancelled = false
    getLocalTeacherClassSubjects(db).then(
      (list) => !cancelled && setClassSubjects(list),
      (err) => !cancelled && setError(String(err)),
    )
    return () => {
      cancelled = true
    }
  }, [db, revision])

  useEffect(() => {
    if (!db || !selectedPair) {
      setTerms([])
      setEvaluations([])
      return
    }
    let cancelled = false
    Promise.all([
      getLocalTermsForClassroom(db, selectedPair.classroomId),
      getLocalEvaluations(db, selectedPair.classroomId, selectedPair.subjectId),
      countPendingOutboxOperations(db),
    ]).then(
      ([nextTerms, nextEvals, pending]) => {
        if (cancelled) return
        setTerms(nextTerms)
        setEvaluations(nextEvals)
        setSync((current) => ({ ...current, pending }))
      },
      (err) => !cancelled && setError(String(err)),
    )
    return () => {
      cancelled = true
    }
  }, [db, selectedPair?.classroomId, selectedPair?.subjectId, revision])

  useEffect(() => {
    if (!db || !selectedEval) {
      setRows([])
      return
    }
    let cancelled = false
    getLocalGradeRows(db, selectedEval.id).then(
      (nextRows) => !cancelled && setRows(nextRows),
      (err) => !cancelled && setError(String(err)),
    )
    return () => {
      cancelled = true
    }
  }, [db, selectedEval?.id, revision])

  async function createEvaluation(input: Omit<SaveLocalEvaluationInput, 'classroomId' | 'subjectId'>) {
    if (!db || !selectedPair) return
    setError(null)
    try {
      const { id } = await saveEvaluationLocally(db, {
        ...input,
        classroomId: selectedPair.classroomId,
        subjectId: selectedPair.subjectId,
      })
      setSelectedEvalId(id)
      setRevision((n) => n + 1)
      synchronize()
      return true
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      return false
    }
  }

  async function saveGrade(input: Omit<RecordLocalGradeInput, 'evaluationId'>) {
    if (!db || !selectedEval) return
    setError(null)
    try {
      await recordGradeLocally(db, { ...input, evaluationId: selectedEval.id })
      setRevision((n) => n + 1)
      synchronize()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  async function acceptServerValue(enrollmentId: string) {
    if (!db || !selectedEval) return
    setError(null)
    try {
      await dismissRejectedGradeOutbox(db, selectedEval.id, enrollmentId)
      setRevision((n) => n + 1)
      synchronize()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  return {
    classSubjects,
    selectedPair,
    selectPair: setSelectedPairKey,
    terms,
    evaluations,
    selectedEval,
    selectEval: setSelectedEvalId,
    rows,
    sync,
    error,
    createEvaluation,
    saveGrade,
    acceptServerValue,
    synchronize,
  }
}
