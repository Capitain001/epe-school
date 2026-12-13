import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildLoginUrl,
  POST_AUTH_PATH,
  resolveSafeNextPath,
} from '../src/client/auth/postAuthRedirect.ts'

test('refuses external or malformed redirect paths', () => {
  for (const value of [
    null,
    '',
    'https://example.com',
    '//example.com',
    '/\\example.com',
    '/\t/path',
    '/\n/path',
    '/\r/path',
  ]) {
    assert.equal(resolveSafeNextPath(value), POST_AUTH_PATH, JSON.stringify(value))
  }
})

test('preserves internal paths and safely builds login URLs', () => {
  assert.equal(resolveSafeNextPath('/invitation/abc'), '/invitation/abc')
  assert.equal(buildLoginUrl('/invitation/abc'), '/login?next=%2Finvitation%2Fabc')
  assert.equal(buildLoginUrl('//example.com'), '/login?next=%2Fdashboard')
})
