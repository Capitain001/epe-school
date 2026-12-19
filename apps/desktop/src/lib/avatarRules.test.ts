import { describe, expect, test } from 'bun:test'
import { avatarCacheKey, avatarRequestUrl, cropSquare } from './avatarRules'

describe('photo : règles pures', () => {
  test('recadrage carré centré (paysage)', () => expect(cropSquare(800, 600)).toEqual({ x: 100, y: 0, side: 600 }))
  test('recadrage carré centré (portrait)', () => expect(cropSquare(600, 900)).toEqual({ x: 0, y: 150, side: 600 }))
  test('image déjà carrée : inchangée', () => expect(cropSquare(500, 500)).toEqual({ x: 0, y: 0, side: 500 }))
  test('adresse de lecture sans double slash', () =>
    expect(avatarRequestUrl('http://192.168.1.10:3000/', 'schools/a/avatars/b-1', 'thumb')).toBe('http://192.168.1.10:3000/api/avatars/schools/a/avatars/b-1?size=thumb'))
  test('clé de cache indépendante du hub', () =>
    expect(avatarCacheKey('schools/a/avatars/b-1', 'full')).toBe('https://avatars.epe.local/schools/a/avatars/b-1?size=full'))
})
