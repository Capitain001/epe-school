import type { LocalDatabase } from './localDatabase.types.ts'
import type { LocalEvaluationType, LocalGradeStatus } from './gradesOutbox.ts'

export type LocalClassSubjectOption = {
  classroomId: string
  classroomName: string
  subjectId: string
  subjectName: string
}

export type LocalTermOption = {
  id: string
  name: string
  startDate: string
  endDate: string
  isClosed: number
}

export type LocalEvaluationItem = {
  id: string
  classroomId: string
  subjectId: string
  termId: string
  termName: string
  type: LocalEvaluationType
  title: string | null
  coefficient: number
  maxScore: number
  heldAt: string | null
  isLocked: number
  pending: number
  rejectedReason: string | null
  isOfflineCreated: number
}

export type LocalGradeRow = {
  enrollmentId: string
  matricule: string
  firstName: string
  lastName: string
  status: LocalGradeStatus | null
  score: number | null
  remark: string | null
  pending: number
  rejectedReason: string | null
}

/** Couples (classe, matière) sur lesquels l'enseignant est affecté. */
export function getLocalTeacherClassSubjects(db: LocalDatabase) {
  return db.query<LocalClassSubjectOption>({
    sql: `SELECT DISTINCT c.id AS classroomId, c.name AS classroomName,
                 s.id AS subjectId, s.name AS subjectName
          FROM (
            SELECT classroom_id, subject_id FROM class_subject
            UNION
            SELECT classroom_id, subject_id FROM timetable_slot
          ) pairs
          JOIN classroom c ON c.id = pairs.classroom_id
          JOIN subject s ON s.id = pairs.subject_id
          ORDER BY c.name, s.name`,
    values: [],
  })
}

/** Trimestres de l'année courante avec état de clôture du conseil de classe. */
export function getLocalTermsForClassroom(db: LocalDatabase, classroomId: string) {
  return db.query<LocalTermOption>({
    sql: `SELECT t.id, t.name, t.start_date AS startDate, t.end_date AS endDate,
                 COALESCE(cc.is_closed, 0) AS isClosed
          FROM term t
          JOIN academic_year ay ON ay.id = t.academic_year_id AND ay.is_current = 1
          LEFT JOIN class_council cc ON cc.term_id = t.id AND cc.classroom_id = ?
          ORDER BY t.start_date`,
    values: [classroomId],
  })
}

/** Évaluations d'un couple (classe, matière) avec état de synchro local. */
export function getLocalEvaluations(db: LocalDatabase, classroomId: string, subjectId: string) {
  return db.query<LocalEvaluationItem>({
    sql: `SELECT ev.id, ev.classroom_id AS classroomId, ev.subject_id AS subjectId,
                 ev.term_id AS termId, COALESCE(t.name, '—') AS termName,
                 ev.type, ev.title, ev.coefficient, ev.max_score AS maxScore,
                 ev.held_at AS heldAt, ev.is_locked AS isLocked,
                 CASE WHEN o.operation_id IS NOT NULL AND o.rejected_reason IS NULL THEN 1 ELSE 0 END AS pending,
                 o.rejected_reason AS rejectedReason,
                 CASE WHEN ev.server_updated_at IS NULL THEN 1 ELSE 0 END AS isOfflineCreated
          FROM evaluation ev
          LEFT JOIN term t ON t.id = ev.term_id
          LEFT JOIN outbox o ON o.entity_key = 'evaluation:' || ev.id
          WHERE ev.classroom_id = ? AND ev.subject_id = ?
          ORDER BY COALESCE(ev.held_at, '9999-12-31') DESC, ev.id DESC`,
    values: [classroomId, subjectId],
  })
}

/** Grille élèves × évaluation avec note locale et statut d'envoi/conflit/rejet. */
export function getLocalGradeRows(db: LocalDatabase, evaluationId: string) {
  return db.query<LocalGradeRow>({
    sql: `SELECT e.id AS enrollmentId, e.matricule, e.first_name AS firstName, e.last_name AS lastName,
                 g.status, g.score, g.remark,
                 CASE WHEN o.operation_id IS NOT NULL AND o.rejected_reason IS NULL THEN 1 ELSE 0 END AS pending,
                 o.rejected_reason AS rejectedReason
          FROM evaluation ev
          JOIN enrollment e ON e.classroom_id = ev.classroom_id AND e.status = 'ACTIVE'
          LEFT JOIN grade g ON g.evaluation_id = ev.id AND g.enrollment_id = e.id
          LEFT JOIN outbox o ON o.entity_key = 'grade:' || ev.id || ':' || e.id
          WHERE ev.id = ?
          ORDER BY e.last_name, e.first_name`,
    values: [evaluationId],
  })
}
