import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canAdmitApplicant, canChangeApplicantStatus } from '../src/services/applicant/policy.ts'
import { exitReasonToEnrollmentStatus, exitReasonToStudentStatus } from '../src/services/student-exit/policy.ts'
import { validateImportRows } from '../src/modules/import/policy.ts'

test('applicant : seuls APPLIED et WAITLISTED peuvent être admis', () => {
  assert.deepEqual(canAdmitApplicant('APPLIED'), { ok: true })
  assert.deepEqual(canAdmitApplicant('WAITLISTED'), { ok: true })
  assert.equal(canAdmitApplicant('ADMITTED').ok, false)
  assert.equal(canAdmitApplicant('REJECTED').ok, false)
  assert.equal(canAdmitApplicant('WITHDRAWN').ok, false)
})

test('applicant : un candidat admis ou clôturé ne change plus de statut', () => {
  assert.deepEqual(canChangeApplicantStatus('APPLIED', 'WAITLISTED'), { ok: true })
  assert.deepEqual(canChangeApplicantStatus('WAITLISTED', 'REJECTED'), { ok: true })
  assert.equal(canChangeApplicantStatus('ADMITTED', 'REJECTED').ok, false)
  assert.equal(canChangeApplicantStatus('REJECTED', 'WAITLISTED').ok, false)
  assert.equal(canChangeApplicantStatus('WITHDRAWN', 'WAITLISTED').ok, false)
})

test('student-exit : mapping raison vers StudentStatus et EnrollmentStatus', () => {
  assert.equal(exitReasonToStudentStatus('TRANSFER'), 'TRANSFERRED')
  assert.equal(exitReasonToEnrollmentStatus('TRANSFER'), 'TRANSFERRED')

  assert.equal(exitReasonToStudentStatus('GRADUATION'), 'ALUMNI')
  assert.equal(exitReasonToEnrollmentStatus('GRADUATION'), 'COMPLETED')

  for (const reason of ['WITHDRAWAL', 'EXCLUSION', 'OTHER'] as const) {
    assert.equal(exitReasonToStudentStatus(reason), 'INACTIVE')
    assert.equal(exitReasonToEnrollmentStatus(reason), 'WITHDRAWN')
  }
})

test('import STUDENTS : validation, normalisation sexe/dates et rapport d’erreurs', () => {
  const result = validateImportRows('STUDENTS', [
    { firstName: ' Ama ', lastName: ' Mensah ', sex: 'f', dateOfBirth: '2014-05-12', birthPlace: 'Lomé' },
    { firstName: 'Koffi', lastName: 'Kodjo', sex: 'M', dateOfBirth: '2013-02-30' },
    { firstName: '', lastName: 'Akouvi', sex: 'X' },
  ])

  assert.equal(result.totalRows, 3)
  assert.equal(result.validRows, 1)
  assert.equal(result.errorRows, 2)
  assert.equal(result.rows[0].status, 'VALID')
  assert.deepEqual(result.rows[0].data, {
    firstName: 'Ama',
    lastName: 'Mensah',
    matricule: null,
    sex: 'FEMALE',
    dateOfBirth: '2014-05-12',
    birthPlace: 'Lomé',
    nationalId: null,
    classroomName: null,
    guardian: null,
  })
  assert.equal(result.rows[1].status, 'ERROR')
  assert.equal(result.rows[1].errors[0]?.field, 'dateOfBirth')
  assert.equal(result.rows[2].status, 'ERROR')
  assert.deepEqual(
    result.rows[2].errors.map((e) => e.field),
    ['firstName', 'sex'],
  )
})

test('import TEACHERS : validation employmentType et hireDate', () => {
  const result = validateImportRows('TEACHERS', [
    { firstName: 'Yao', lastName: 'Tchalla', hireDate: '2024-09-01', employmentType: 'permanent' },
    { firstName: 'Afi', lastName: 'Sossou', employmentType: 'FREELANCE' },
  ])

  assert.equal(result.validRows, 1)
  assert.equal(result.errorRows, 1)
  assert.deepEqual(result.rows[0].data, {
    firstName: 'Yao',
    lastName: 'Tchalla',
    hireDate: '2024-09-01',
    employmentType: 'PERMANENT',
  })
  assert.equal(result.rows[1].errors[0]?.field, 'employmentType')
})

test('import GUARDIANS : validation prénom/nom et profession', () => {
  const result = validateImportRows('GUARDIANS', [
    { firstName: 'Kossi', lastName: 'Amouzou', occupation: 'Commerçant' },
    { firstName: ' ', lastName: '' },
  ])

  assert.equal(result.validRows, 1)
  assert.equal(result.errorRows, 1)
  assert.deepEqual(result.rows[0].data, {
    firstName: 'Kossi',
    lastName: 'Amouzou',
    occupation: 'Commerçant',
  })
})

test('import STUDENTS : matricule, date FR, tuteur obligatoire téléphone, lien et classe inconnue', () => {
  const result = validateImportRows(
    'STUDENTS',
    [
      {
        firstName: 'Ama',
        lastName: 'Mensah',
        matricule: '2025-0042',
        dateOfBirth: '12/05/2014',
        nationalId: 'TG-99',
        classroomName: '6e A',
        guardianLastName: 'Mensah',
        guardianFirstName: 'Kossi',
        guardianPhone: '90 11 22 33',
        guardianRelationship: 'Père',
      },
      {
        firstName: 'Koffi',
        lastName: 'Kodjo',
        classroomName: 'Classe Inexistante',
        guardianLastName: 'Kodjo',
        guardianFirstName: 'Afi',
        guardianPhone: '',
        guardianRelationship: 'Voisin',
      },
    ],
    { knownClassroomNames: new Set(['6e a']) },
  )

  assert.equal(result.validRows, 1)
  assert.equal(result.errorRows, 1)
  assert.deepEqual(result.rows[0].data, {
    firstName: 'Ama',
    lastName: 'Mensah',
    matricule: '2025-0042',
    sex: null,
    dateOfBirth: '2014-05-12',
    birthPlace: null,
    nationalId: 'TG-99',
    classroomName: '6e A',
    guardian: {
      firstName: 'Kossi',
      lastName: 'Mensah',
      phone: '90 11 22 33',
      relationship: 'FATHER',
    },
  })
  assert.deepEqual(
    result.rows[1].errors.map((e) => e.field),
    ['classroomName', 'guardianPhone', 'guardianRelationship'],
  )
})
