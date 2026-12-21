import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildStudentIdentityKey,
  findDuplicateStudentRows,
  normalizePersonName,
  type ExistingStudentSnapshot,
} from '../src/modules/import/studentDuplicates.ts'

const EXISTING: ExistingStudentSnapshot[] = [
  {
    id: 'st-active',
    matricule: '20260001',
    firstName: 'Ama',
    lastName: 'MENSAH',
    dateOfBirth: '2014-05-12',
    status: 'ACTIVE',
    exitDate: null,
    nationalId: 'TG-001',
  },
  {
    id: 'st-exited',
    matricule: '20240018',
    firstName: 'Éloïse',
    lastName: 'Jean-Pierre',
    dateOfBirth: '2012-03-08',
    status: 'TRANSFERRED',
    exitDate: '2025-06-30',
    nationalId: null,
  },
  {
    id: 'st-nodob',
    matricule: '20250007',
    firstName: 'Koffi',
    lastName: 'Agbo',
    dateOfBirth: null,
    status: 'ACTIVE',
    exitDate: null,
    nationalId: null,
  },
]

test('normalizePersonName ignore accents, casse, tirets et espaces multiples', () => {
  assert.equal(normalizePersonName('MENSAH  Ama'), normalizePersonName('mensah ama'))
  assert.equal(normalizePersonName('Éloïse'), normalizePersonName('Eloise'))
  assert.equal(normalizePersonName('Jean-Pierre'), normalizePersonName('Jean Pierre'))
  assert.equal(
    buildStudentIdentityKey('MENSAH', 'Ama', '2014-05-12'),
    buildStudentIdentityKey('  mensah ', 'AMA', '2014-05-12'),
  )
})

test('doublon actif, ancien élève à réadmettre et homonyme sans date', () => {
  const res = findDuplicateStudentRows(
    [
      { rowNumber: 1, lastName: 'Mensah', firstName: 'AMA', dateOfBirth: '2014-05-12', matricule: null, nationalId: null },
      { rowNumber: 2, lastName: 'Jean Pierre', firstName: 'Eloise', dateOfBirth: '2012-03-08', matricule: null, nationalId: null },
      { rowNumber: 3, lastName: 'MENSAH', firstName: 'Ama', dateOfBirth: null, matricule: null, nationalId: null },
      { rowNumber: 4, lastName: 'Agbo', firstName: 'Koffi', dateOfBirth: '2013-07-01', matricule: null, nationalId: null },
    ],
    EXISTING,
  )

  const activeDup = res.get(1)
  assert.equal(activeDup?.kind, 'ERROR')
  if (activeDup?.kind === 'ERROR') {
    assert.match(activeDup.message, /20260001/)
  }

  const former = res.get(2)
  assert.equal(former?.kind, 'FORMER_STUDENT')
  if (former?.kind === 'FORMER_STUDENT') {
    assert.equal(former.existingStudentId, 'st-exited')
    assert.equal(former.exitDate, '2025-06-30')
  }

  assert.equal(res.get(3)?.kind, 'HOMONYM')
  assert.equal(res.get(4)?.kind, 'HOMONYM')
})

test('jumeaux autorisés, doublons intra-fichier, matricule et nationalId uniques', () => {
  const res = findDuplicateStudentRows(
    [
      // Jumeau de MENSAH Ama : même nom + même date, prénom différent → OK
      { rowNumber: 1, lastName: 'MENSAH', firstName: 'Yao', dateOfBirth: '2014-05-12', matricule: null, nationalId: null },
      // Doublon intra-fichier de la ligne 1 → ERROR
      { rowNumber: 2, lastName: 'mensah', firstName: 'yao', dateOfBirth: '2014-05-12', matricule: null, nationalId: null },
      // Matricule existant en base → ERROR
      { rowNumber: 3, lastName: 'Kodjo', firstName: 'Afi', dateOfBirth: '2015-01-01', matricule: '20260001', nationalId: null },
      // Deux lignes avec le même matricule dans le fichier → 4 OK, 5 ERROR
      { rowNumber: 4, lastName: 'Kodjo', firstName: 'Afi', dateOfBirth: '2015-01-01', matricule: 'OLD-99', nationalId: null },
      { rowNumber: 5, lastName: 'Sossou', firstName: 'Esi', dateOfBirth: '2015-02-02', matricule: 'old-99', nationalId: null },
      // Identifiant national déjà utilisé en base → ERROR
      { rowNumber: 6, lastName: 'Tchalla', firstName: 'Komi', dateOfBirth: '2014-08-08', matricule: null, nationalId: 'tg-001' },
      // Deux élèves sans nationalId → OK (null ne se heurte pas)
      { rowNumber: 7, lastName: 'Tchalla', firstName: 'Adjo', dateOfBirth: '2014-09-09', matricule: null, nationalId: null },
    ],
    EXISTING,
  )

  assert.equal(res.get(1)?.kind, 'OK')
  assert.equal(res.get(2)?.kind, 'ERROR')
  assert.equal(res.get(3)?.kind, 'ERROR')
  assert.equal(res.get(4)?.kind, 'OK')
  assert.equal(res.get(5)?.kind, 'ERROR')
  assert.equal(res.get(6)?.kind, 'ERROR')
  assert.equal(res.get(7)?.kind, 'OK')
})
