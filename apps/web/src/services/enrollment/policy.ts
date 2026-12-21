// Règles pures du domaine inscription (testables sans base de données).
// « Courante » = sans date de sortie (`leftAt`) — voir ./scope.ts.

import type { StudentOperationErrorCode } from '@epe/types'

export type EnrollmentRefusal =
  | 'STUDENT_INACTIVE'
  | 'ALREADY_ENROLLED_IN_YEAR'
  | 'SAME_CLASSROOM'
  | 'YEAR_MISMATCH'
  | 'CLASSROOM_FULL'

export const ENROLLMENT_REFUSAL_MESSAGE: Record<EnrollmentRefusal, string> = {
  STUDENT_INACTIVE: 'Cet élève n’est plus actif dans l’établissement.',
  ALREADY_ENROLLED_IN_YEAR: 'Cet élève a déjà une inscription en cours cette année. Changez-le de classe.',
  SAME_CLASSROOM: 'Cet élève est déjà dans cette classe.',
  YEAR_MISMATCH: 'Le changement de classe se fait dans la même année scolaire.',
  CLASSROOM_FULL: 'Cette classe a atteint son effectif maximum.',
}

/** Code stable envoyé au client pour chaque refus (le bureau en tire sa phrase). */
export const ENROLLMENT_REFUSAL_CODE: Record<EnrollmentRefusal, StudentOperationErrorCode> = {
  STUDENT_INACTIVE: 'ENROLLMENT_STUDENT_INACTIVE',
  ALREADY_ENROLLED_IN_YEAR: 'ENROLLMENT_ALREADY_ENROLLED_IN_YEAR',
  SAME_CLASSROOM: 'ENROLLMENT_SAME_CLASSROOM',
  YEAR_MISMATCH: 'ENROLLMENT_YEAR_MISMATCH',
  CLASSROOM_FULL: 'ENROLLMENT_CLASSROOM_FULL',
}

type Target = { maxStudents: number | null; activeCount: number }
type Result = { ok: true } | { ok: false; reason: EnrollmentRefusal }

const refuse = (reason: EnrollmentRefusal): Result => ({ ok: false, reason })

function hasRoom({ maxStudents, activeCount }: Target) {
  return maxStudents === null || activeCount < maxStudents
}

/** Première inscription d'un élève dans l'année de la classe visée. */
export function checkCreate(input: {
  studentStatus: 'ACTIVE' | 'TRANSFERRED' | 'ALUMNI' | 'INACTIVE'
  hasActiveInYear: boolean
  target: Target
}): Result {
  if (input.studentStatus !== 'ACTIVE') return refuse('STUDENT_INACTIVE')
  if (input.hasActiveInYear) return refuse('ALREADY_ENROLLED_IN_YEAR')
  if (!hasRoom(input.target)) return refuse('CLASSROOM_FULL')
  return { ok: true }
}

/** Changement de classe : clôture de l'inscription courante + nouvelle ligne dans la même année. */
export function checkChange(input: {
  current: { classroomId: string; academicYearId: string }
  target: Target & { classroomId: string; academicYearId: string }
}): Result {
  if (input.current.classroomId === input.target.classroomId) return refuse('SAME_CLASSROOM')
  if (input.current.academicYearId !== input.target.academicYearId) return refuse('YEAR_MISMATCH')
  if (!hasRoom(input.target)) return refuse('CLASSROOM_FULL')
  return { ok: true }
}
