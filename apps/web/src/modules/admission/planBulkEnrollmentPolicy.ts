// Règles pures de planification d'une inscription en lot (Lot 4 — testables sans DB).
// Réutilise `checkCreate` et `ENROLLMENT_REFUSAL_MESSAGE` du service `enrollment`.
import {
  checkCreate,
  ENROLLMENT_REFUSAL_MESSAGE,
  type EnrollmentRefusal,
} from '../../services/enrollment/policy.ts'

export const MAX_BULK_ENROLLMENT_STUDENTS = 500

export type BulkEnrollmentMovementType =
  | 'NEW_ENROLLMENT'
  | 'TRANSFER_IN'
  | 'READMISSION'
  | 'RE_ENROLLMENT'
  | 'PROMOTION'
  | 'REPEAT'

export type BulkEnrollmentAssignment = {
  studentId: string
  classroomId: string
}

export type BulkEnrollmentStudentInfo = {
  id: string
  matricule: string
  studentName: string
  status: 'ACTIVE' | 'TRANSFERRED' | 'ALUMNI' | 'INACTIVE'
  activeAcademicYearIds: ReadonlySet<string>
}

export type BulkEnrollmentFeePreview = {
  id: string
  name: string
  amount: number
}

export type BulkEnrollmentClassroomInfo = {
  id: string
  name: string
  academicYearId: string
  maxStudents: number | null
  activeCount: number
  fees: readonly BulkEnrollmentFeePreview[]
}

export type BulkEnrollmentItemRefusal =
  | EnrollmentRefusal
  | 'STUDENT_NOT_FOUND'
  | 'CLASSROOM_NOT_FOUND'
  | 'DUPLICATE_IN_SELECTION'

export type BulkEnrollmentPlannedItem = {
  studentId: string
  matricule: string
  studentName: string
  classroomId: string
  classroomName: string
  outcome: 'ENROLL' | 'REFUSED'
  reason: BulkEnrollmentItemRefusal | null
  message: string | null
}

export type BulkEnrollmentClassroomGroup = {
  classroomId: string
  classroomName: string
  academicYearId: string
  maxStudents: number | null
  currentActiveCount: number
  remainingBefore: number | null
  requestedCount: number
  acceptedCount: number
  refusedCount: number
  overflowCount: number
  remainingAfter: number | null
  fees: BulkEnrollmentFeePreview[]
  feeTotalPerStudent: number
  estimatedTotalFees: number
}

export type BulkEnrollmentPlan = {
  items: BulkEnrollmentPlannedItem[]
  classroomGroups: BulkEnrollmentClassroomGroup[]
  counts: {
    total: number
    accepted: number
    refused: number
    overflow: number
    estimatedTotalFees: number
    canCommit: boolean
  }
}

function refusalMessage(
  reason: BulkEnrollmentItemRefusal,
  classroomName: string,
  maxStudents: number | null,
): string {
  if (reason === 'STUDENT_NOT_FOUND') return 'Dossier élève introuvable dans cette école.'
  if (reason === 'CLASSROOM_NOT_FOUND') return 'Classe cible introuvable dans cette école.'
  if (reason === 'DUPLICATE_IN_SELECTION') return 'Élève présent deux fois dans la sélection.'
  if (reason === 'CLASSROOM_FULL') {
    return maxStudents !== null
      ? `La classe ${classroomName} accepte ${maxStudents} élèves maximum.`
      : ENROLLMENT_REFUSAL_MESSAGE.CLASSROOM_FULL
  }
  return ENROLLMENT_REFUSAL_MESSAGE[reason]
}

/**
 * Planifie une inscription en lot (classe unique ou plusieurs classes regroupées).
 * - Respecte l'ordre de sélection pour l'attribution des places restantes.
 * - Calcule exactement le dépassement (`overflowCount`) par classe et global.
 * - Tout-ou-rien : `canCommit` est vrai uniquement si `accepted > 0 && refused === 0`.
 */
export function planBulkEnrollment(
  assignments: readonly BulkEnrollmentAssignment[],
  studentsById: ReadonlyMap<string, BulkEnrollmentStudentInfo>,
  classroomsById: ReadonlyMap<string, BulkEnrollmentClassroomInfo>,
  options: { generateFees: boolean },
): BulkEnrollmentPlan {
  const items: BulkEnrollmentPlannedItem[] = []
  const seenStudents = new Set<string>()
  const runningCounts = new Map<string, number>()

  type MutableGroup = {
    classroom: BulkEnrollmentClassroomInfo
    requestedCount: number
    acceptedCount: number
    refusedCount: number
    overflowCount: number
  }
  const groupOrder: string[] = []
  const groupsById = new Map<string, MutableGroup>()

  function getOrCreateGroup(classroom: BulkEnrollmentClassroomInfo): MutableGroup {
    let group = groupsById.get(classroom.id)
    if (!group) {
      group = {
        classroom,
        requestedCount: 0,
        acceptedCount: 0,
        refusedCount: 0,
        overflowCount: 0,
      }
      groupsById.set(classroom.id, group)
      groupOrder.push(classroom.id)
      runningCounts.set(classroom.id, classroom.activeCount)
    }
    return group
  }

  let totalAccepted = 0
  let totalRefused = 0
  let totalOverflow = 0

  for (const assignment of assignments) {
    const student = studentsById.get(assignment.studentId)
    const classroom = classroomsById.get(assignment.classroomId)
    const group = classroom ? getOrCreateGroup(classroom) : null
    if (group) group.requestedCount++

    const studentName = student?.studentName ?? 'Élève inconnu'
    const matricule = student?.matricule ?? ''
    const classroomName = classroom?.name ?? 'Classe inconnue'

    if (seenStudents.has(assignment.studentId)) {
      totalRefused++
      if (group) group.refusedCount++
      items.push({
        studentId: assignment.studentId,
        matricule,
        studentName,
        classroomId: assignment.classroomId,
        classroomName,
        outcome: 'REFUSED',
        reason: 'DUPLICATE_IN_SELECTION',
        message: refusalMessage('DUPLICATE_IN_SELECTION', classroomName, classroom?.maxStudents ?? null),
      })
      continue
    }
    seenStudents.add(assignment.studentId)

    if (!student) {
      totalRefused++
      if (group) group.refusedCount++
      items.push({
        studentId: assignment.studentId,
        matricule,
        studentName,
        classroomId: assignment.classroomId,
        classroomName,
        outcome: 'REFUSED',
        reason: 'STUDENT_NOT_FOUND',
        message: refusalMessage('STUDENT_NOT_FOUND', classroomName, classroom?.maxStudents ?? null),
      })
      continue
    }

    if (!classroom || !group) {
      totalRefused++
      items.push({
        studentId: assignment.studentId,
        matricule,
        studentName,
        classroomId: assignment.classroomId,
        classroomName,
        outcome: 'REFUSED',
        reason: 'CLASSROOM_NOT_FOUND',
        message: refusalMessage('CLASSROOM_NOT_FOUND', classroomName, null),
      })
      continue
    }

    const activeCount = runningCounts.get(classroom.id) ?? classroom.activeCount
    const verdict = checkCreate({
      studentStatus: student.status,
      hasActiveInYear: student.activeAcademicYearIds.has(classroom.academicYearId),
      target: { maxStudents: classroom.maxStudents, activeCount },
    })

    if (!verdict.ok) {
      totalRefused++
      group.refusedCount++
      if (verdict.reason === 'CLASSROOM_FULL') {
        group.overflowCount++
        totalOverflow++
      }
      items.push({
        studentId: student.id,
        matricule: student.matricule,
        studentName: student.studentName,
        classroomId: classroom.id,
        classroomName: classroom.name,
        outcome: 'REFUSED',
        reason: verdict.reason,
        message: refusalMessage(verdict.reason, classroom.name, classroom.maxStudents),
      })
      continue
    }

    runningCounts.set(classroom.id, activeCount + 1)
    totalAccepted++
    group.acceptedCount++
    items.push({
      studentId: student.id,
      matricule: student.matricule,
      studentName: student.studentName,
      classroomId: classroom.id,
      classroomName: classroom.name,
      outcome: 'ENROLL',
      reason: null,
      message: null,
    })
  }

  let grandTotalFees = 0
  const classroomGroups: BulkEnrollmentClassroomGroup[] = groupOrder.map((id) => {
    const g = groupsById.get(id)!
    const { classroom } = g
    const remainingBefore =
      classroom.maxStudents === null ? null : Math.max(0, classroom.maxStudents - classroom.activeCount)
    const remainingAfter =
      classroom.maxStudents === null
        ? null
        : Math.max(0, classroom.maxStudents - (classroom.activeCount + g.acceptedCount))
    const fees = options.generateFees ? [...classroom.fees] : []
    const feeTotalPerStudent = fees.reduce((sum, f) => sum + f.amount, 0)
    const estimatedTotalFees = feeTotalPerStudent * g.acceptedCount
    grandTotalFees += estimatedTotalFees

    return {
      classroomId: classroom.id,
      classroomName: classroom.name,
      academicYearId: classroom.academicYearId,
      maxStudents: classroom.maxStudents,
      currentActiveCount: classroom.activeCount,
      remainingBefore,
      requestedCount: g.requestedCount,
      acceptedCount: g.acceptedCount,
      refusedCount: g.refusedCount,
      overflowCount: g.overflowCount,
      remainingAfter,
      fees,
      feeTotalPerStudent,
      estimatedTotalFees,
    }
  })

  return {
    items,
    classroomGroups,
    counts: {
      total: assignments.length,
      accepted: totalAccepted,
      refused: totalRefused,
      overflow: totalOverflow,
      estimatedTotalFees: grandTotalFees,
      canCommit: totalAccepted > 0 && totalRefused === 0,
    },
  }
}

