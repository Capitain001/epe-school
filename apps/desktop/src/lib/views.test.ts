import { describe, expect, test } from 'bun:test'
import { GROUPS, PATHS, VIEWS, viewForPath } from './views'

describe('views', () => {
  test('chaque écran a un chemin unique, dérivé de son identifiant', () => {
    expect(new Set(VIEWS.map((v) => v.to)).size).toBe(VIEWS.length)
    for (const view of VIEWS) expect(view.to).toBe(PATHS[view.id])
    for (const view of VIEWS) if (view.id !== 'home') expect(view.to).toBe(`/${view.id}`)
  })

  test('Alt+1…9 couvre tous les écrans', () => {
    expect(VIEWS.length).toBeLessThanOrEqual(9)
  })

  test('les groupes gardent l’ordre de la barre latérale', () => {
    expect(GROUPS).toEqual(['Pilotage', 'Structure', 'Personnes', 'Planning', 'Administration'])
  })

  test('viewForPath retrouve l’écran, ignore la barre finale, retombe sur l’accueil', () => {
    expect(viewForPath('/').id).toBe('home')
    expect(viewForPath('/students').id).toBe('students')
    expect(viewForPath('/students/').id).toBe('students')
    expect(viewForPath('/inconnu').id).toBe('home')
  })
})
