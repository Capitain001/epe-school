import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildInvitationUrl, canInviteRole } from '../src/services/invitation/policy.ts'
import { buildSchoolSlug } from '../src/services/school/slug.ts'

test('pas d’élévation de privilège par invitation', () => {
  assert.equal(canInviteRole(['ADMIN'], 'ADMIN'), true)
  assert.equal(canInviteRole(['DIRECTOR'], 'ADMIN'), false)
  assert.equal(canInviteRole(['PERSONNEL'], 'DIRECTOR'), false)
  assert.equal(canInviteRole(['PERSONNEL'], 'TEACHER'), true)
})

test('lien et slug', () => {
  assert.equal(buildInvitationUrl('https://a.tg', 't1'), 'https://a.tg/invitation/t1')
  assert.equal(buildSchoolSlug('Lycée Saint-Joseph !', 'ab12'), 'lycee-saint-joseph-ab12')
})
