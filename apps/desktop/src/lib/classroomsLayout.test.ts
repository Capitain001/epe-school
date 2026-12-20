import { expect, test } from 'bun:test'
import {
  countPlannedLevels,
  describeAddLevelsLabel,
  describeAddSeriesLabel,
  describeClassroomCapacity,
  describeCreateClassesLabel,
  groupLevelsByCycle,
  planClassCreation,
  planPresetAdditions,
  planSeriesAdditions,
  resolveStructureLayout,
  shouldShowClassroomSearch,
} from './classroomsLayout'
import { CYCLE_PRESETS, SERIES_PRESETS } from './schoolStructure'

test('école neuve : année manquante bloque, niveaux d’abord et dépliés', () => {
  const layout = resolveStructureLayout({ hasCurrentYear: false, levelCount: 0, classroomCount: 0 })
  expect(layout).toEqual({ blocker: 'year', sectionOrder: ['levels', 'classes'], levelsExpanded: true, classFormExpanded: false })
})

test('année en cours mais aucun niveau : les niveaux bloquent la création de classes', () => {
  const layout = resolveStructureLayout({ hasCurrentYear: true, levelCount: 0, classroomCount: 0 })
  expect(layout.blocker).toBe('levels')
  expect(layout.sectionOrder).toEqual(['levels', 'classes'])
  expect(layout.classFormExpanded).toBe(false)
})

test('niveaux présents, aucune classe : classes d’abord, formulaire déplié, niveaux repliés', () => {
  const layout = resolveStructureLayout({ hasCurrentYear: true, levelCount: 13, classroomCount: 0 })
  expect(layout).toEqual({ blocker: null, sectionOrder: ['classes', 'levels'], levelsExpanded: false, classFormExpanded: true })
})

test('des classes existent : le formulaire reste replié', () => {
  expect(resolveStructureLayout({ hasCurrentYear: true, levelCount: 13, classroomCount: 4 }).classFormExpanded).toBe(false)
})

test('recherche proposée au-delà de 8 classes', () => {
  expect(shouldShowClassroomSearch(8)).toBe(false)
  expect(shouldShowClassroomSearch(9)).toBe(true)
})

test('groupLevelsByCycle garde l’ordre reçu', () => {
  const levels = [
    { name: 'CP1', cycle: { name: 'Primaire' } },
    { name: '6e', cycle: { name: 'Collège' } },
    { name: 'CP2', cycle: { name: 'Primaire' } },
  ]
  expect(groupLevelsByCycle(levels).map((g) => [g.cycleName, g.levels.map((l) => l.name)])).toEqual([
    ['Primaire', ['CP1', 'CP2']],
    ['Collège', ['6e']],
  ])
})

test('planPresetAdditions : tout manque dans une école neuve', () => {
  const additions = planPresetAdditions(CYCLE_PRESETS, [])
  expect(additions.map((a) => a.cycleName)).toEqual(['Primaire', 'Collège', 'Lycée'])
  expect(countPlannedLevels(additions)).toBe(13)
})

test('planPresetAdditions : ne propose que les niveaux manquants, rangs conservés', () => {
  const additions = planPresetAdditions(CYCLE_PRESETS, [{ name: '6e' }, { name: '5e' }])
  const college = additions.find((a) => a.cycleName === 'Collège')
  expect(college?.levels).toEqual([{ name: '4e', order: 2 }, { name: '3e', order: 3 }])
  expect(college?.cycleOrder).toBe(1)
})

test('planPresetAdditions : un niveau déjà présent dans un autre cycle n’est pas recréé (nom unique par école)', () => {
  const additions = planPresetAdditions(CYCLE_PRESETS, [{ name: '6e' }])
  expect(additions.find((a) => a.cycleName === 'Collège')?.levels.map((l) => l.name)).toEqual(['5e', '4e', '3e'])
})

test('planPresetAdditions : cycle complet = plus rien à proposer', () => {
  const primary = CYCLE_PRESETS[0].levels.map((name) => ({ name }))
  expect(planPresetAdditions(CYCLE_PRESETS, primary).map((a) => a.cycleName)).toEqual(['Collège', 'Lycée'])
})

test('libellés d’ajout de niveaux', () => {
  expect(describeAddLevelsLabel(0)).toBe('Ajouter des niveaux')
  expect(describeAddLevelsLabel(1)).toBe('Ajouter 1 niveau')
  expect(describeAddLevelsLabel(13)).toBe('Ajouter 13 niveaux')
})

test('une seule classe porte le nom du niveau, sans lettre', () => {
  const plan = planClassCreation({ levelName: 'CP1', count: 1, style: 'NUMBERS', existingNames: [] })
  expect(plan).toEqual({ names: ['CP1'], alreadyExist: false, usesNamingStyle: false })
})

test('plusieurs classes : lettres ou numéros, sans celles qui existent', () => {
  const letters = planClassCreation({ levelName: '6e', count: 3, style: 'LETTERS', existingNames: ['6e b'] })
  expect(letters.names).toEqual(['6e A', '6e C'])
  expect(letters.usesNamingStyle).toBe(true)
  expect(planClassCreation({ levelName: '6e', count: 2, style: 'NUMBERS', existingNames: [] }).names).toEqual(['6e 1', '6e 2'])
})

test('tout existe déjà : signalé, rien à créer', () => {
  const plan = planClassCreation({ levelName: '6e', count: 2, style: 'LETTERS', existingNames: ['6e A', '6e B'] })
  expect(plan).toMatchObject({ names: [], alreadyExist: true })
})

test('sans niveau choisi ou avec un nombre invalide : rien à créer, pas d’alerte « existent déjà »', () => {
  expect(planClassCreation({ levelName: null, count: 3, style: 'LETTERS', existingNames: [] })).toMatchObject({ names: [], alreadyExist: false })
  expect(planClassCreation({ levelName: '6e', count: Number.NaN, style: 'LETTERS', existingNames: [] })).toMatchObject({ names: [], alreadyExist: false })
})

test('libellés de création de classes', () => {
  expect(describeCreateClassesLabel(0)).toBe('Créer les classes')
  expect(describeCreateClassesLabel(1)).toBe('Créer la classe')
  expect(describeCreateClassesLabel(4)).toBe('Créer 4 classes')
})

test('effectif : sans maximum pas de jauge ; plein à 100 % ; jauge plafonnée', () => {
  expect(describeClassroomCapacity(12, null)).toEqual({ enrolled: 12, max: null, isFull: false, barWidth: null })
  expect(describeClassroomCapacity(10, 40)).toMatchObject({ isFull: false, barWidth: '25%' })
  expect(describeClassroomCapacity(40, 40)).toMatchObject({ isFull: true, barWidth: '100%' })
  expect(describeClassroomCapacity(45, 40).barWidth).toBe('100%')
})

test('séries de départ : A4, C et D proposées sur une école neuve', () => {
  expect(SERIES_PRESETS.map((series) => series.name)).toEqual(['A4', 'C', 'D'])
  expect(planSeriesAdditions(SERIES_PRESETS, []).map((series) => series.name)).toEqual(['A4', 'C', 'D'])
})

test('séries de départ : celles déjà créées (casse et espaces ignorés) ne sont pas reproposées', () => {
  expect(planSeriesAdditions(SERIES_PRESETS, [{ name: 'c' }, { name: ' A4 ' }]).map((series) => series.name)).toEqual(['D'])
  expect(planSeriesAdditions(SERIES_PRESETS, [{ name: 'A4' }, { name: 'C' }, { name: 'D' }])).toEqual([])
})

test('séries propres à l’école : une série ajoutée ne change pas la proposition de départ', () => {
  const school = [{ name: 'F3' }, { name: 'G2' }]
  expect(planSeriesAdditions(SERIES_PRESETS, school)).toHaveLength(3)
})

test('libellé du bouton d’ajout de séries', () => {
  expect(describeAddSeriesLabel(0)).toBe('Ajouter des séries')
  expect(describeAddSeriesLabel(1)).toBe('Ajouter 1 série')
  expect(describeAddSeriesLabel(3)).toBe('Ajouter 3 séries')
})
