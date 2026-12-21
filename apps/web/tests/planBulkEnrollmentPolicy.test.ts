import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  planBulkEnrollment,
  type BulkEnrollmentClassroomInfo,
  type BulkEnrollmentStudentInfo,
} from '../src/modules/admission/planBulkEnrollmentPolicy.ts'

function student(id: string, opts: Partial<BulkEnrollmentStudentInfo> = {}): BulkEnrollmentStudentInfo {
  return {
    id,
    matricule: `2026-${id}`,
    studentName: `ELEVE ${id}`,
    status: 'ACTIVE',
    activeAcademicYearIds: new Set(),
    ...opts,
  }
}

function classroom(id: string, opts: Partial<BulkEnrollmentClassroomInfo> = {}): BulkEnrollmentClassroomInfo {
  return {
    id,
    name: `Classe ${id}`,
    academicYearId: 'year-1',
    maxStudents: 30,
    activeCount: 0,
    fees: [{ id: 'fee-1', name: 'Scolarité', amount: 25000 }],
    ...opts,
  }
}

test('effectif exactement atteint (15 sur 15) puis dépassé (16e refusé avec overflow = 1)', () => {
  const cls = classroom('c1', { name: '6e A', maxStudents: 15, activeCount: 0 })
  const classrooms = new Map([[cls.id, cls]])
  const students = new Map<string, BulkEnrollmentStudentInfo>()
  const assignments15 = []
  for (let i = 1; i <= 16; i++) {
    const s = student(`s${i}`)
    students.set(s.id, s)
    if (i <= 15) assignments15.push({ studentId: s.id, classroomId: cls.id })
  }

  const ok = planBulkEnrollment(assignments15, students, classrooms, { generateFees: false })
  assert.equal(ok.counts.accepted, 15)
  assert.equal(ok.counts.refused, 0)
  assert.equal(ok.counts.overflow, 0)
  assert.equal(ok.counts.canCommit, true)
  assert.equal(ok.classroomGroups[0]?.remainingAfter, 0)
  assert.equal(ok.counts.estimatedTotalFees, 0)

  const overflow = planBulkEnrollment(
    [...assignments15, { studentId: 's16', classroomId: cls.id }],
    students,
    classrooms,
    { generateFees: true },
  )
  assert.equal(overflow.counts.accepted, 15)
  assert.equal(overflow.counts.refused, 1)
  assert.equal(overflow.counts.overflow, 1)
  assert.equal(overflow.counts.canCommit, false)
  assert.equal(overflow.items[15]?.reason, 'CLASSROOM_FULL')
  assert.equal(overflow.classroomGroups[0]?.overflowCount, 1)
})

test('classe sans maximum, élève déjà inscrit, inactif et doublon dans la sélection', () => {
  const cls = classroom('c-open', { maxStudents: null, activeCount: 50 })
  const classrooms = new Map([[cls.id, cls]])
  const students = new Map<string, BulkEnrollmentStudentInfo>([
    ['s-ok', student('s-ok')],
    ['s-already', student('s-already', { activeAcademicYearIds: new Set(['year-1']) })],
    ['s-inactive', student('s-inactive', { status: 'TRANSFERRED' })],
  ])

  const plan = planBulkEnrollment(
    [
      { studentId: 's-ok', classroomId: cls.id },
      { studentId: 's-ok', classroomId: cls.id },
      { studentId: 's-already', classroomId: cls.id },
      { studentId: 's-inactive', classroomId: cls.id },
    ],
    students,
    classrooms,
    { generateFees: false },
  )

  assert.equal(plan.counts.accepted, 1)
  assert.equal(plan.counts.refused, 3)
  assert.equal(plan.counts.canCommit, false)
  assert.equal(plan.items[0]?.outcome, 'ENROLL')
  assert.equal(plan.items[1]?.reason, 'DUPLICATE_IN_SELECTION')
  assert.equal(plan.items[2]?.reason, 'ALREADY_ENROLLED_IN_YEAR')
  assert.equal(plan.items[3]?.reason, 'STUDENT_INACTIVE')
  assert.equal(plan.classroomGroups[0]?.remainingBefore, null)
})

test('regroupement par classe et calcul des frais optionnels', () => {
  const c1 = classroom('c1', { name: '6e A', maxStudents: 10, activeCount: 8, fees: [{ id: 'f1', name: 'Scolarité', amount: 30000 }] })
  const c2 = classroom('c2', { name: '5e B', maxStudents: 10, activeCount: 5, fees: [{ id: 'f2', name: 'Scolarité', amount: 35000 }] })
  const classrooms = new Map([
    [c1.id, c1],
    [c2.id, c2],
  ])
  const students = new Map([
    ['s1', student('s1')],
    ['s2', student('s2')],
    ['s3', student('s3')],
  ])

  const withFees = planBulkEnrollment(
    [
      { studentId: 's1', classroomId: c1.id },
      { studentId: 's2', classroomId: c1.id },
      { studentId: 's3', classroomId: c2.id },
    ],
    students,
    classrooms,
    { generateFees: true },
  )
  assert.equal(withFees.counts.canCommit, true)
  assert.equal(withFees.classroomGroups.length, 2)
  assert.equal(withFees.classroomGroups[0]?.estimatedTotalFees, 60000)
  assert.equal(withFees.classroomGroups[1]?.estimatedTotalFees, 35000)
  assert.equal(withFees.counts.estimatedTotalFees, 95000)

  const withoutFees = planBulkEnrollment(
    [
      { studentId: 's1', classroomId: c1.id },
      { studentId: 's3', classroomId: c2.id },
    ],
    students,
    classrooms,
    { generateFees: false },
  )
  assert.equal(withoutFees.counts.estimatedTotalFees, 0)
  assert.deepEqual(withoutFees.classroomGroups[0]?.fees, [])
})

