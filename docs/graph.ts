// src/cache/server/graph.ts
// Graphe d'invalidation serveur — union des *_GRAPH de chaque service +
// point d'entrée pour invalidateCache/invalidateEvent.
//
// Ce fichier ne contient QUE le vocabulaire métier du projet courant :
// quelles données sont cachées, avec quel profil de vie, quels services
// participent au graphe d'invalidation. Le mécanisme (key(), updateTag,
// try/catch silencieux) vit dans ./engine — ne rien y ajouter ici.
//
// Convention (scopeId = schoolId, le tenant est l'école) :
// - LISTE  => CACHE.X(schoolId)          → "x:<schoolId>"
// - DÉTAIL => CACHE.X(schoolId, id)      → "x:<schoolId>:<id>"
// - GLOBAL => CACHE.X()                  → "x" (rare : PLAN, USER…)
//
// Côté query :    "use cache" + cacheTag(CACHE.X(schoolId)) + cacheLife(CACHE.X.life)
//                 (schoolId = PARAMÈTRE de la fonction, jamais lu en interne)
// Côté mutation :  invalidateEvent("X_CREATED", schoolId) — depuis database/
//                  <model>.mutations.ts du service concerné, jamais depuis la query.
//
// ⚠ CACHE (le registre de clés) vit dans ./key.ts, zéro dépendance service.
// CE fichier-ci importe les *_GRAPH de chaque service, donc tout
// services/<x>/cache.ts qui importerait CACHE d'ICI recréerait un cycle
// (cf. commentaire en tête de ./key.ts).
import { CACHE_LIFE, createInvalidators } from "./engine";
import { CACHE } from "./key";

// ─────────────────────────────────────────────────────────────────────────────
// 1. Imports des graphes par service
// ─────────────────────────────────────────────────────────────────────────────
// Tenant
import { SCHOOL_GRAPH } from "@/services/school/cache";
import { USER_SCHOOL_GRAPH } from "@/services/user-school/cache";
import { USER_GRAPH } from "@/services/user/cache";
import { SCHOOL_USAGE_GRAPH } from "@/services/school-usage/cache";
import { SUBSCRIPTION_GRAPH } from "@/services/subscription/cache";
import { PLAN_GRAPH } from "@/services/plan/cache";
import { INVITATION_GRAPH } from "@/services/invitation/cache";
import { APPROVAL_REQUEST_GRAPH } from "@/services/approval-request/cache";
import { DOCUMENT_GRAPH } from "@/services/document/cache";
// RBAC
import { FUNCTION_GRAPH } from "@/services/function/cache";
import { USER_FUNCTION_GRAPH } from "@/services/user-function/cache";
import { PERMISSION_GRAPH } from "@/services/permission/cache";
// Académique
import { ACADEMIC_YEAR_GRAPH } from "@/services/academic-year/cache";
import { TERM_GRAPH } from "@/services/term/cache";
import { CYCLE_GRAPH } from "@/services/cycle/cache";
import { GRADE_LEVEL_GRAPH } from "@/services/grade-level/cache";
import { SERIES_GRAPH } from "@/services/series/cache";
import { CLASSROOM_GRAPH } from "@/services/classroom/cache";
import { SUBJECT_GRAPH } from "@/services/subject/cache";
import { CLASS_SUBJECT_GRAPH } from "@/services/class-subject/cache";
import { ROOM_GRAPH } from "@/services/room/cache";
import { CALENDAR_EVENT_GRAPH } from "@/services/calendar-event/cache";
// Personnes
import { TEACHER_GRAPH } from "@/services/teacher/cache";
import { TEACHER_SUBJECT_GRAPH } from "@/services/teacher-subject/cache";
import { STUDENT_GRAPH } from "@/services/student/cache";
import { GUARDIAN_GRAPH } from "@/services/guardian/cache";
import { GUARDIAN_STUDENT_GRAPH } from "@/services/guardian-student/cache";
import { ENROLLMENT_GRAPH } from "@/services/enrollment/cache";
// Présences
import { TIMETABLE_SLOT_GRAPH } from "@/services/timetable-slot/cache";
import { ATTENDANCE_GRAPH } from "@/services/attendance/cache";
// Évaluation
import { EVALUATION_GRAPH } from "@/services/evaluation/cache";
import { GRADE_GRAPH } from "@/services/grade/cache";
// Finance
import { FEE_STRUCTURE_GRAPH } from "@/services/fee-structure/cache";
import { STUDENT_FEE_GRAPH } from "@/services/student-fee/cache";
import { PAYMENT_GRAPH } from "@/services/payment/cache";
import { CASH_SESSION_GRAPH } from "@/services/cash-session/cache";
import { EXPENSE_CATEGORY_GRAPH } from "@/services/expense-category/cache";
import { EXPENSE_GRAPH } from "@/services/expense/cache";
// Communication
import { CHANNEL_GRAPH } from "@/services/channel/cache";
import { CHANNEL_MEMBER_GRAPH } from "@/services/channel-member/cache";
import { MESSAGE_GRAPH } from "@/services/message/cache";
import { NOTIFICATION_GRAPH } from "@/services/notification/cache";
import { NOTE_GRAPH } from "@/services/note/cache";
// ⚠ À ÉTENDRE — un import par service à données cachées.

// ─────────────────────────────────────────────────────────────────────────────
// 2. Registre CACHE — défini dans ./key.ts, ré-exporté ici pour commodité
// ─────────────────────────────────────────────────────────────────────────────
export { CACHE };

// ─────────────────────────────────────────────────────────────────────────────
// 3. Graphe d'invalidation — union des graphes par service
// ─────────────────────────────────────────────────────────────────────────────
export const CACHE_GRAPH = {
  // Tenant
  ...SCHOOL_GRAPH,
  ...USER_SCHOOL_GRAPH,
  ...USER_GRAPH,
  ...SCHOOL_USAGE_GRAPH,
  ...SUBSCRIPTION_GRAPH,
  ...PLAN_GRAPH,
  ...INVITATION_GRAPH,
  ...APPROVAL_REQUEST_GRAPH,
  ...DOCUMENT_GRAPH,
  // RBAC
  ...FUNCTION_GRAPH,
  ...USER_FUNCTION_GRAPH,
  ...PERMISSION_GRAPH,
  // Académique
  ...ACADEMIC_YEAR_GRAPH,
  ...TERM_GRAPH,
  ...CYCLE_GRAPH,
  ...GRADE_LEVEL_GRAPH,
  ...SERIES_GRAPH,
  ...CLASSROOM_GRAPH,
  ...SUBJECT_GRAPH,
  ...CLASS_SUBJECT_GRAPH,
  ...ROOM_GRAPH,
  ...CALENDAR_EVENT_GRAPH,
  // Personnes
  ...TEACHER_GRAPH,
  ...TEACHER_SUBJECT_GRAPH,
  ...STUDENT_GRAPH,
  ...GUARDIAN_GRAPH,
  ...GUARDIAN_STUDENT_GRAPH,
  ...ENROLLMENT_GRAPH,
  // Présences
  ...TIMETABLE_SLOT_GRAPH,
  ...ATTENDANCE_GRAPH,
  // Évaluation
  ...EVALUATION_GRAPH,
  ...GRADE_GRAPH,
  // Finance
  ...FEE_STRUCTURE_GRAPH,
  ...STUDENT_FEE_GRAPH,
  ...PAYMENT_GRAPH,
  ...CASH_SESSION_GRAPH,
  ...EXPENSE_CATEGORY_GRAPH,
  ...EXPENSE_GRAPH,
  // Communication
  ...CHANNEL_GRAPH,
  ...CHANNEL_MEMBER_GRAPH,
  ...MESSAGE_GRAPH,
  ...NOTIFICATION_GRAPH,
  ...NOTE_GRAPH,
  // ⚠ À ÉTENDRE — spreader chaque <SERVICE>_GRAPH importé.
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// 4. Invalidation — ne pas réimplémenter, toujours passer par le moteur
// ─────────────────────────────────────────────────────────────────────────────
export const { invalidateCache, invalidateEvent } = createInvalidators(
  CACHE,
  CACHE_GRAPH
);

// Ré-export pratique : les call sites qui posent juste cacheLife(CACHE.X.life)
// n'ont besoin que de ce fichier, pas d'importer ./engine directement.
export { CACHE_LIFE };
export type { CacheLifeProfile } from "./engine";
