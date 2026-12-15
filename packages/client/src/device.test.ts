import { expect, test } from 'bun:test'
import { describePlatform } from './device.ts'

test('plateforme : système et type depuis l’agent utilisateur', () => {
  expect(describePlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/120')).toEqual({ os: 'Windows', type: 'desktop' })
  expect(describePlatform('Mozilla/5.0 (Linux; Android 14) Mobile Chrome/120')).toEqual({ os: 'Android', type: 'mobile' })
  expect(describePlatform('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)')).toEqual({ os: 'iOS', type: 'tablet' })
  expect(describePlatform('')).toEqual({ os: 'Inconnu', type: 'desktop' })
})
