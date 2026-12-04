// src/cache/client/key.ts
// Registre métier des clés de cache React Query (projet scolaire). Ce fichier
// ne contient QUE le vocabulaire applicatif (quelles entités, quelles
// variantes) — le mécanisme (entityKeys, subKey, durées, presets) vit dans
// ./engine.
//
// ⚠ Isolation tenant côté client : les clés NE portent PAS le schoolId. Au
// changement d'école active, vider tout le cache (`queryClient.clear()`) — un
// parent multi-écoles ne doit jamais voir les données de l'école précédente.
// Si une clé doit coexister entre deux écoles, y mettre `schoolId` en premier
// segment.
import { entityKeys, subKey } from "./engine";

export const CACHE_KEYS = {
  // ── Personnes ──
  STUDENTS: entityKeys("students"), // ALL → ["students"], byId(id) → ["students", id]
  TEACHERS: entityKeys("teachers"),
  GUARDIANS: {
    BY_STUDENT: subKey("guardians", "by-student"), // (studentId)
  },
  ENROLLMENTS: {
    BY_CLASSROOM: subKey("enrollments", "by-classroom"), // (classroomId)
    BY_STUDENT: subKey("enrollments", "by-student"), // (studentId)
  },

  // ── Académique ──
  ACADEMIC_YEARS: {
    ALL: ["academic-years"] as const,
    CURRENT: ["academic-years", "current"] as const,
  },
  CLASSROOMS: {
    ...entityKeys("classrooms"),
    BY_YEAR: subKey("classrooms", "by-year"), // (academicYearId)
  },
  CLASS_SUBJECTS: {
    BY_CLASSROOM: subKey("class-subjects", "by-classroom"), // (classroomId)
  },

  // ── Emploi du temps & présences ──
  TIMETABLE: {
    BY_CLASSROOM: subKey("timetable", "by-classroom"), // (classroomId)
    BY_TEACHER: ({ teacherId }: { teacherId?: string } = {}) =>
      ["timetable", "by-teacher", teacherId ?? "me"] as const,
    TEACHER_DAY: ({ teacherId, dayKey }: { teacherId: string; dayKey: string }) =>
      ["timetable", "teacher-day", teacherId, dayKey] as const,
  },
  ATTENDANCES: {
    // pointage d'un créneau à une date : (slotId, dateKey)
    BY_SLOT: subKey("attendances", "by-slot"),
    BY_ENROLLMENT: subKey("attendances", "by-enrollment"), // (enrollmentId)
  },

  // ── Évaluations & notes ──
  EVALUATIONS: {
    BY_CLASSROOM_TERM: ({ classroomId, termId }: { classroomId: string; termId: string }) =>
      ["evaluations", "by-classroom-term", classroomId, termId] as const,
  },
  GRADES: {
    BY_EVALUATION: subKey("grades", "by-evaluation"), // (evaluationId)
    BY_ENROLLMENT: subKey("grades", "by-enrollment"), // (enrollmentId)
    // moyennes/rangs : calculés à la volée côté serveur, jamais stockés
    AVERAGES: ({ classroomId, termId }: { classroomId: string; termId: string }) =>
      ["grades", "averages", classroomId, termId] as const,
  },

  // ── Finance ──
  FEE_STRUCTURES: {
    BY_YEAR: subKey("fee-structures", "by-year"), // (academicYearId)
  },
  STUDENT_FEES: {
    BY_ENROLLMENT: subKey("student-fees", "by-enrollment"), // (enrollmentId)
    UNPAID: (filters: Record<string, unknown>) => ["student-fees", "unpaid", filters] as const,
  },
  PAYMENTS: {
    BY_STUDENT_FEE: subKey("payments", "by-student-fee"), // (studentFeeId)
    BY_CASH_SESSION: subKey("payments", "by-cash-session"), // (cashSessionId)
  },
  CASH_SESSIONS: {
    ACTIVE: ["cash-sessions", "active"] as const,
    ALL: ["cash-sessions", "all"] as const,
  },
  EXPENSES: {
    BY_STATUS: (status: string) => ["expenses", "by-status", status] as const,
    ALL: ["expenses", "all"] as const,
  },

  // ── Gouvernance & accès ──
  FUNCTIONS: {
    ALL: ["functions", "all"] as const,
    WITH_USERS: ["functions", "with-users"] as const,
  },
  MEMBERS: {
    ALL: ["members", "all"] as const, // UserSchool de l'école active
    BY_ROLE: (role: string) => ["members", "by-role", role] as const,
  },
  INVITATIONS: {
    ALL: ["invitations", "all"] as const,
    PENDING: ["invitations", "pending"] as const, // usedAt IS NULL
  },
  APPROVAL_REQUESTS: {
    PENDING: ["approval-requests", "pending"] as const,
  },

  // ── Communication ──
  NOTIFICATIONS: {
    ALL: ["notifications"] as const,
    UNREAD_COUNT: ["notifications", "unread-count"] as const,
  },
  CHANNELS: {
    ALL: ["channels"] as const,
  },
  MESSAGES: {
    ALL: ["messages"] as const,
    BY_CHANNEL: (channelId: string) => ["messages", "by-channel", channelId] as const,
  },
  NOTES: {
    MINE: ["notes", "mine"] as const,
    BY_TARGET: ({ resourceType, targetId }: { resourceType: string; targetId: string }) =>
      ["notes", "by-target", resourceType, targetId] as const,
  },
} as const;

export type CacheKeys = typeof CACHE_KEYS;

// Ré-exports pratiques pour les call sites qui n'ont besoin que du registre.
export { CACHE_TIME, QUERY_PRESETS } from "./engine";
