import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  assertCanEditProfileFields,
  normalizeDocumentChecklist,
  normalizeMedicalInfo,
  projectStudentProfileForViewer,
  resolveStudentProfilePermissions,
  validateEmergencyOrder,
} from '../src/services/student-info/policy.ts'

const SAMPLE_RAW = {
  nationalId: 'TG-2026-001',
  previousSchoolName: 'EPP Tokoin',
  previousLevel: 'CM2',
  previousAverage: 14.5,
  medicalInfo: {
    bloodGroup: 'O+',
    allergies: 'Arachides',
    chronicConditions: 'Asthme léger',
    emergencyNote: 'Ventoline dans le sac',
  },
  confidentialNotes: 'Suivi social en cours.',
  documentChecklist: {
    birthCertificate: true,
    exitCertificate: false,
    vaccination: true,
    insurance: false,
    photo: true,
  },
}

test('permissions : ADMIN et DIRECTOR ont accès complet à la santé et aux notes', () => {
  const adminPerms = resolveStudentProfilePermissions(['ADMIN'], [])
  assert.deepEqual(adminPerms, {
    canReadMedical: true,
    canEditMedical: true,
    canReadConfidentialNotes: true,
    canEditConfidentialNotes: true,
  })
  const projected = projectStudentProfileForViewer(SAMPLE_RAW, adminPerms)
  assert.equal(projected.medicalInfo?.bloodGroup, 'O+')
  assert.equal(projected.confidentialNotes, 'Suivi social en cours.')
})

test('permissions : un utilisateur sans DOCUMENT_MEDICAL ni DISCIPLINE ne reçoit jamais la santé ni les notes', () => {
  const staffPerms = resolveStudentProfilePermissions(['SECRETARY'], [{ resource: 'STUDENT', action: 'READ' }])
  assert.equal(staffPerms.canReadMedical, false)
  assert.equal(staffPerms.canEditMedical, false)
  assert.equal(staffPerms.canReadConfidentialNotes, false)
  assert.equal(staffPerms.canEditConfidentialNotes, false)

  const projected = projectStudentProfileForViewer(SAMPLE_RAW, staffPerms)
  assert.equal(projected.nationalId, 'TG-2026-001')
  assert.equal(projected.documentChecklist.birthCertificate, true)
  assert.equal(projected.medicalInfo, null)
  assert.equal(projected.confidentialNotes, null)

  assert.equal(assertCanEditProfileFields({ medicalInfo: { allergies: 'X' } }, staffPerms).ok, false)
  assert.equal(assertCanEditProfileFields({ confidentialNotes: 'Secret' }, staffPerms).ok, false)
  assert.equal(assertCanEditProfileFields({}, staffPerms).ok, true)
})

test('permissions granulaires : DOCUMENT_MEDICAL sans DISCIPLINE', () => {
  const nursePerms = resolveStudentProfilePermissions(
    ['STAFF'],
    [
      { resource: 'DOCUMENT_MEDICAL', action: 'READ' },
      { resource: 'DOCUMENT_MEDICAL', action: 'UPDATE' },
    ],
  )
  const projected = projectStudentProfileForViewer(SAMPLE_RAW, nursePerms)
  assert.equal(projected.medicalInfo?.allergies, 'Arachides')
  assert.equal(projected.confidentialNotes, null)
  assert.equal(assertCanEditProfileFields({ medicalInfo: { allergies: 'Aucune' } }, nursePerms).ok, true)
  assert.equal(assertCanEditProfileFields({ confidentialNotes: 'Test' }, nursePerms).ok, false)
})

test('normalisation medicalInfo, documentChecklist et validation emergencyOrder', () => {
  assert.deepEqual(normalizeMedicalInfo({ bloodGroup: 'INVALID', allergies: '  Pollen  ' }), {
    bloodGroup: null,
    allergies: 'Pollen',
    chronicConditions: null,
    emergencyNote: null,
  })
  assert.deepEqual(normalizeDocumentChecklist({ birthCertificate: true, photo: 'yes' }), {
    birthCertificate: true,
    exitCertificate: false,
    vaccination: false,
    insurance: false,
    photo: false,
  })
  assert.equal(validateEmergencyOrder(null).ok, true)
  assert.equal(validateEmergencyOrder(1).ok, true)
  assert.equal(validateEmergencyOrder(0).ok, false)
  assert.equal(validateEmergencyOrder(1.5).ok, false)
})
