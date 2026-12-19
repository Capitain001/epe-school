import { test } from 'node:test'
import assert from 'node:assert/strict'
import { acceptInvitationRequest } from '../src/client/auth/authRequests.ts'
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

test('envoie le compte dans le format attendu par l’API d’acceptation', async () => {
  const originalFetch = globalThis.fetch
  let requestBody: unknown
  globalThis.fetch = (async (
    _input: Parameters<typeof fetch>[0],
    init?: Parameters<typeof fetch>[1],
  ) => {
    requestBody = JSON.parse(String(init?.body))
    return Response.json({ schoolId: 'school-1' })
  }) as typeof fetch

  try {
    await acceptInvitationRequest('token', {
      password: 'motdepasse123',
      firstName: 'Ada',
      lastName: 'Lovelace',
    })
    assert.deepEqual(requestBody, {
      account: {
        password: 'motdepasse123',
        firstName: 'Ada',
        lastName: 'Lovelace',
      },
    })
  } finally {
    globalThis.fetch = originalFetch
  }
})
