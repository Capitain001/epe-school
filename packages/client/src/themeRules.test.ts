import { describe, expect, test } from 'bun:test'
import { parseThemeMode, resolveTheme } from './themeRules.ts'

describe('thème', () => {
  test('mode inconnu ou absent : automatique', () => {
    expect(parseThemeMode(null)).toBe('system')
    expect(parseThemeMode('violet')).toBe('system')
  })
  test('modes connus conservés', () => {
    expect(parseThemeMode('dark')).toBe('dark')
    expect(parseThemeMode('light')).toBe('light')
  })
  test('automatique suit le système', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
  })
  test('un choix explicite ignore le système', () => {
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })
})
