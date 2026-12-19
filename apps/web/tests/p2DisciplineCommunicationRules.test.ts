import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isValidSanctionDateRange } from '../src/services/discipline-sanction/policy.ts'
import { validateAnnouncementAudience } from '../src/services/announcement/policy.ts'

test('discipline-sanction : dates ordonnées quand les deux sont renseignées', () => {
  assert.equal(isValidSanctionDateRange(null, null), true)
  assert.equal(isValidSanctionDateRange(new Date('2026-10-01'), null), true)
  assert.equal(isValidSanctionDateRange(new Date('2026-10-01'), new Date('2026-10-01')), true)
  assert.equal(isValidSanctionDateRange(new Date('2026-10-01'), new Date('2026-10-05')), true)
  assert.equal(isValidSanctionDateRange(new Date('2026-10-05'), new Date('2026-10-01')), false)
})

test('announcement : audience CLASSROOM ⇔ classroomId renseigné', () => {
  assert.deepEqual(validateAnnouncementAudience({ audience: 'CLASSROOM', classroomId: 'c1' }), { ok: true })
  assert.equal(validateAnnouncementAudience({ audience: 'CLASSROOM', classroomId: null }).ok, false)
  assert.deepEqual(validateAnnouncementAudience({ audience: 'ALL_GUARDIANS', classroomId: null }), { ok: true })
  assert.equal(validateAnnouncementAudience({ audience: 'ALL_STAFF', classroomId: 'c1' }).ok, false)
})
