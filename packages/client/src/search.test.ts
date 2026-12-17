import { describe, expect, test } from 'bun:test'
import { matchesQuery } from './search.ts'

describe('matchesQuery', () => {
  test('requête vide : tout passe', () => expect(matchesQuery('  ', 'Awa')).toBe(true))
  test('sans accent ni casse', () => expect(matchesQuery('elève', 'Élève Kossi')).toBe(true))
  test('tous les mots doivent correspondre, dans n’importe quelle valeur', () => {
    expect(matchesQuery('kossi mensah', 'Mensah', 'Kossi')).toBe(true)
    expect(matchesQuery('kossi awa', 'Mensah', 'Kossi')).toBe(false)
  })
  test('valeurs absentes ignorées', () => expect(matchesQuery('a', null, undefined, 'Awa')).toBe(true))
})
