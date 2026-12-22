// src/cache/server/key.ts
//
// Registre PUR des clés de cache — uniquement CACHE, zéro dépendance vers un
// service métier. Ce découpage existe pour casser le cycle d'imports avec
// ./graph.ts (qui, lui, importe les *_GRAPH de chaque service pour construire
// CACHE_GRAPH) : si un `services/<x>/cache.ts` importait CACHE depuis
// ./graph.ts, chaque import de CACHE forcerait l'évaluation de TOUS les
// *_GRAPH — y compris celui du service en cours d'évaluation — d'où le
// "Cannot access '<X>_GRAPH' before initialization" selon l'ordre de
// chargement des modules.
//
// Règle : tout src/services/<x>/cache.ts qui exporte un <X>_GRAPH DOIT
// importer CACHE depuis CE fichier (jamais depuis ./graph). Les autres
// consommateurs (query.ts, actions, composants…) peuvent importer CACHE
// depuis ici ou depuis ./graph (qui le ré-exporte) — les deux sont sûrs
// tant qu'ils n'exportent pas eux-mêmes un *_GRAPH consommé par ./graph.
//
// Scope : le tenant est l'ÉCOLE. `scopeId` = schoolId partout :
//   CACHE.X(schoolId)      → "x:<schoolId>"        (liste)
//   CACHE.X(schoolId, id)  → "x:<schoolId>:<id>"   (détail)
//   CACHE.X()              → "x"                    (global : PLAN, USER…)
// Durées : LONG = référentiel stable · MEDIUM = défaut · SHORT = transactionnel.
// Carte complète modèle → service → clé : SKILL.md service-module-pattern, annexe A.
import { CACHE_LIFE, key } from "./engine";

export const CACHE = {
  // ── Tenant ──
  SCHOOL: key("school", CACHE_LIFE.LONG),
  USER_SCHOOL: key("user-school"),
  USER: key("user"),
  SCHOOL_USAGE: key("school-usage", CACHE_LIFE.SHORT),
  SUBSCRIPTION: key("subscription"),
  PLAN: key("plan", CACHE_LIFE.LONG),
  INVITATION: key("invitation"),
  APPROVAL_REQUEST: key("approval-request"),
  DOCUMENT: key("document"),
  // ── RBAC ──
  FUNCTION: key("function", CACHE_LIFE.LONG),
  USER_FUNCTION: key("user-function"),
  PERMISSION: key("permission", CACHE_LIFE.LONG),
  // ── Académique ──
  ACADEMIC_YEAR: key("academic-year", CACHE_LIFE.LONG),
  TERM: key("term", CACHE_LIFE.LONG),
  CYCLE: key("cycle", CACHE_LIFE.LONG),
  GRADE_LEVEL: key("grade-level", CACHE_LIFE.LONG),
  SERIES: key("series", CACHE_LIFE.LONG),
  CLASSROOM: key("classroom"),
  SUBJECT: key("subject", CACHE_LIFE.LONG),
  CLASS_SUBJECT: key("class-subject"),
  ROOM: key("room", CACHE_LIFE.LONG),
  CALENDAR_EVENT: key("calendar-event", CACHE_LIFE.LONG),
  // ── Personnes ──
  TEACHER: key("teacher"),
  TEACHER_SUBJECT: key("teacher-subject"),
  STUDENT: key("student"),
  STUDENT_INFO: key("student-info"),
  GUARDIAN: key("guardian"),
  GUARDIAN_STUDENT: key("guardian-student"),
  ENROLLMENT: key("enrollment"),
  APPLICANT: key("applicant"),
  STUDENT_EXIT: key("student-exit"),
  IMPORT_BATCH: key("import-batch", CACHE_LIFE.SHORT),
  // ── Présences ──
  TIME_PERIOD: key("time-period", CACHE_LIFE.LONG),
  TIMETABLE_SLOT: key("timetable-slot"),
  ATTENDANCE: key("attendance", CACHE_LIFE.SHORT),
  ABSENCE_JUSTIFICATION: key("absence-justification", CACHE_LIFE.SHORT),
  SLOT_EXCEPTION: key("slot-exception", CACHE_LIFE.SHORT),
  LESSON_LOG: key("lesson-log", CACHE_LIFE.SHORT),
  // ── Évaluation ──
  GRADING_SCALE: key("grading-scale", CACHE_LIFE.LONG),
  EVALUATION: key("evaluation"),
  GRADE: key("grade", CACHE_LIFE.SHORT),
  SUBJECT_APPRECIATION: key("subject-appreciation"),
  CLASS_COUNCIL: key("class-council"),
  COUNCIL_DECISION: key("council-decision"),
  REPORT_CARD: key("report-card"),
  // ── Finance ──
  DISCOUNT_POLICY: key("discount-policy", CACHE_LIFE.LONG),
  FEE_STRUCTURE: key("fee-structure", CACHE_LIFE.LONG),
  STUDENT_FEE: key("student-fee"),
  FEE_INSTALLMENT: key("fee-installment"),
  PAYMENT: key("payment", CACHE_LIFE.SHORT),
  PAYMENT_ALLOCATION: key("payment-allocation", CACHE_LIFE.SHORT),
  PAYMENT_TRANSACTION: key("payment-transaction", CACHE_LIFE.SHORT),
  CASH_SESSION: key("cash-session", CACHE_LIFE.SHORT),
  EXPENSE_CATEGORY: key("expense-category", CACHE_LIFE.LONG),
  EXPENSE: key("expense"),
  // ── Communication ──
  NUMBER_RANGE: key("number-range", CACHE_LIFE.SHORT),
  DISCIPLINE_INCIDENT: key("discipline-incident", CACHE_LIFE.SHORT),
  DISCIPLINE_SANCTION: key("discipline-sanction", CACHE_LIFE.SHORT),
  ANNOUNCEMENT: key("announcement"),
  ANNOUNCEMENT_DELIVERY: key("announcement-delivery", CACHE_LIFE.SHORT),
  CHANNEL: key("channel"),
  CHANNEL_MEMBER: key("channel-member"),
  MESSAGE: key("message", CACHE_LIFE.SHORT),
  NOTIFICATION: key("notification", CACHE_LIFE.SHORT),
  NOTE: key("note"),
  // ⚠ À ÉTENDRE — une entrée par entité cachée (+ <SERVICE>_GRAPH + import dans ./graph) :
  // ENTITY: key("entity"),
  // RESOURCE: key("resource", CACHE_LIFE.SHORT),
} as const;