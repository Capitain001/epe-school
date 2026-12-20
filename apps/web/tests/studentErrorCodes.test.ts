import assert from 'node:assert/strict'
import { test } from 'node:test'
import { STUDENT_OPERATION_ERROR_CODES, isGenericErrorCode, isStudentOperationErrorCode } from '../../../packages/types/src/errors.ts'
import { ENROLLMENT_REFUSAL_CODE, ENROLLMENT_REFUSAL_MESSAGE, checkChange, checkCreate } from '../src/services/enrollment/policy.ts'
import { validateImportRows } from '../src/modules/import/policy.ts'
import { BIRTH_PLACE_MAX_LENGTH } from '../src/services/student/policy.ts'

test('chaque refus d’inscription a un code stable du contrat partagé et un texte de repli', () => {
  const reasons = Object.keys(ENROLLMENT_REFUSAL_MESSAGE)
  assert.deepEqual(Object.keys(ENROLLMENT_REFUSAL_CODE).sort(), reasons.sort())
  for (const code of Object.values(ENROLLMENT_REFUSAL_CODE)) assert.ok(isStudentOperationErrorCode(code), code)
  assert.equal(new Set(Object.values(ENROLLMENT_REFUSAL_CODE)).size, reasons.length)
})

test('les refus produits par la policy se traduisent en codes stables', () => {
  const full = { maxStudents: 1, activeCount: 1 }
  const create = checkCreate({ studentStatus: 'ACTIVE', hasActiveInYear: false, target: full })
  assert.equal(create.ok, false)
  if (!create.ok) assert.equal(ENROLLMENT_REFUSAL_CODE[create.reason], 'ENROLLMENT_CLASSROOM_FULL')
  const change = checkChange({
    current: { classroomId: 'a', academicYearId: 'y' },
    target: { classroomId: 'a', academicYearId: 'y', ...full },
  })
  if (!change.ok) assert.equal(ENROLLMENT_REFUSAL_CODE[change.reason], 'ENROLLMENT_SAME_CLASSROOM')
})

test('les codes du domaine sont uniques et distincts des codes génériques', () => {
  assert.equal(new Set(STUDENT_OPERATION_ERROR_CODES).size, STUDENT_OPERATION_ERROR_CODES.length)
  for (const code of STUDENT_OPERATION_ERROR_CODES) assert.equal(isGenericErrorCode(code), false, code)
  assert.equal(isStudentOperationErrorCode('CONFLICT'), false)
  assert.equal(isStudentOperationErrorCode(undefined), false)
})

test('lieu de naissance : 120 caractères en import comme en saisie directe', () => {
  assert.equal(BIRTH_PLACE_MAX_LENGTH, 120)
  const row = (birthPlace: string) => ({ firstName: 'Ama', lastName: 'Mensah', birthPlace })
  const ok = validateImportRows('STUDENTS', [row('L'.repeat(120))])
  assert.equal(ok.rows[0].status, 'VALID')
  const tooLong = validateImportRows('STUDENTS', [row('L'.repeat(121))])
  assert.equal(tooLong.rows[0].status, 'ERROR')
  assert.equal(tooLong.rows[0].errors[0].field, 'birthPlace')
})
