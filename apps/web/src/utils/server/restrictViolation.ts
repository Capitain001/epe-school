// Lecture d'un refus de suppression Postgres « RESTRICT » (code 23001, remonté par Prisma en P2039 sur PGlite).
// Fichier sans dépendance : testable seul.

const BLOCKING_TABLE_LABELS: Record<string, string> = {
  Classroom: 'des classes',
  ClassSubject: 'les matières d’une classe',
  TimetableSlot: 'l’emploi du temps',
  Enrollment: 'des inscriptions',
  GradeLevel: 'des niveaux',
  Teacher: 'un enseignant',
  Term: 'des périodes',
  Evaluation: 'des évaluations',
  Attendance: 'des présences',
  Room: 'des salles',
  Subject: 'des matières',
}

export type RestrictViolation = { blockingTable: string | null; constraint: string | null }

/** null si le message n'est pas un refus RESTRICT (ce n'est alors pas à ce code de le traiter). */
export function parseRestrictViolation(message: string): RestrictViolation | null {
  if (!/violates RESTRICT setting of foreign key constraint/i.test(message)) return null
  return {
    constraint: /foreign key constraint "([^"]+)"/i.exec(message)?.[1] ?? null,
    // « …on table "Subject" violates RESTRICT … constraint "X" on table "ClassSubject" » : la bloquante est la dernière.
    blockingTable: /foreign key constraint "[^"]+" on table "([^"]+)"/i.exec(message)?.[1] ?? null,
  }
}

/** Phrase pour l'utilisateur : ce qui empêche la suppression, ou la phrase générique. */
export function describeRestrictViolation(violation: RestrictViolation, fallback: string): string {
  const label = violation.blockingTable ? BLOCKING_TABLE_LABELS[violation.blockingTable] : undefined
  if (!label) return fallback
  return `Suppression impossible : cet élément est utilisé par ${label}. Retirez-les d’abord.`
}
