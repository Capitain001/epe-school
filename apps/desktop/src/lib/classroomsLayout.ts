// Organisation de l'onglet « Classes » (structure de l'école) : quoi afficher, dans quel ordre, avec quels libellés.
// Fonctions pures (testables sans interface) ; les composants ne font que les afficher.

import { buildClassNames, excludeExistingNames } from './schoolStructure'

/** Au-delà de ce nombre de classes, un champ de recherche est proposé. */
export const CLASSROOM_SEARCH_THRESHOLD = 8

export type StructureBlocker = 'year' | 'levels' | null
export type StructureSection = 'levels' | 'classes'

export type StructureLayout = {
  /** Ce qui empêche de créer des classes pour l'instant. */
  blocker: StructureBlocker
  /** Les niveaux passent en premier tant qu'il n'y en a aucun ; ensuite les classes (le contenu principal). */
  sectionOrder: [StructureSection, StructureSection]
  /** Panneau des niveaux déplié par défaut : seulement tant qu'il n'y a aucun niveau. */
  levelsExpanded: boolean
  /** Formulaire de création de classes déplié par défaut : quand tout est prêt et qu'il n'y a encore aucune classe. */
  classFormExpanded: boolean
}

export function resolveStructureLayout(input: { hasCurrentYear: boolean; levelCount: number; classroomCount: number }): StructureLayout {
  const blocker: StructureBlocker = !input.hasCurrentYear ? 'year' : input.levelCount === 0 ? 'levels' : null
  return {
    blocker,
    sectionOrder: input.levelCount === 0 ? ['levels', 'classes'] : ['classes', 'levels'],
    levelsExpanded: input.levelCount === 0,
    classFormExpanded: blocker === null && input.classroomCount === 0,
  }
}

export const shouldShowClassroomSearch = (classroomCount: number) => classroomCount > CLASSROOM_SEARCH_THRESHOLD

/** Niveaux regroupés par cycle, dans l'ordre reçu (le serveur trie par cycle puis par rang). */
export function groupLevelsByCycle<T extends { cycle: { name: string } }>(levels: T[]): { cycleName: string; levels: T[] }[] {
  const groups = new Map<string, T[]>()
  for (const level of levels) groups.set(level.cycle.name, [...(groups.get(level.cycle.name) ?? []), level])
  return [...groups.entries()].map(([cycleName, items]) => ({ cycleName, levels: items }))
}

type CyclePreset = { readonly name: string; readonly levels: readonly string[] }

export type PresetAddition = {
  cycleName: string
  /** Rang du cycle parmi les modèles. */
  cycleOrder: number
  /** Niveaux manquants, avec leur rang dans le modèle (les rangs des niveaux déjà présents sont conservés). */
  levels: { name: string; order: number }[]
}

/**
 * Niveaux des modèles qui manquent encore. Le nom d'un niveau est unique dans toute l'école (tous cycles confondus) :
 * un niveau déjà présent dans un autre cycle n'est donc pas à recréer.
 */
export function planPresetAdditions(presets: readonly CyclePreset[], existingLevels: { name: string }[]): PresetAddition[] {
  const taken = new Set(existingLevels.map((level) => level.name))
  return presets
    .map((preset, cycleOrder) => ({
      cycleName: preset.name,
      cycleOrder,
      levels: preset.levels.flatMap((name, order) => (taken.has(name) ? [] : [{ name, order }])),
    }))
    .filter((addition) => addition.levels.length > 0)
}

export type SeriesPreset = { readonly name: string; readonly description: string }

/** Séries du modèle qui manquent encore (le nom d'une série est unique dans l'école ; casse et espaces ignorés). */
export function planSeriesAdditions(presets: readonly SeriesPreset[], existingSeries: { name: string }[]): SeriesPreset[] {
  const taken = new Set(existingSeries.map((series) => series.name.trim().toLowerCase()))
  return presets.filter((preset) => !taken.has(preset.name.trim().toLowerCase()))
}

export function describeAddSeriesLabel(count: number) {
  if (count <= 0) return 'Ajouter des séries'
  return count === 1 ? 'Ajouter 1 série' : `Ajouter ${count} séries`
}

export const countPlannedLevels = (additions: PresetAddition[]) => additions.reduce((total, addition) => total + addition.levels.length, 0)

export function describeAddLevelsLabel(levelCount: number) {
  if (levelCount <= 0) return 'Ajouter des niveaux'
  return levelCount === 1 ? 'Ajouter 1 niveau' : `Ajouter ${levelCount} niveaux`
}

export type ClassCreationPlan = {
  /** Noms à créer (ceux qui existent déjà sont retirés). */
  names: string[]
  /** Tout ce qui était demandé existe déjà. */
  alreadyExist: boolean
  /** Le style de noms (A, B… ou 1, 2…) ne compte que pour plusieurs classes : une seule classe porte le nom du niveau. */
  usesNamingStyle: boolean
}

/** Noms de classes à créer pour un niveau : une seule classe = le nom du niveau (« CP1 »), sinon « 6e A », « 6e B »… */
export function planClassCreation(input: {
  levelName: string | null
  count: number
  style: 'LETTERS' | 'NUMBERS'
  existingNames: string[]
}): ClassCreationPlan {
  const count = Math.floor(input.count)
  const usesNamingStyle = count > 1
  if (!input.levelName) return { names: [], alreadyExist: false, usesNamingStyle }
  const wanted = count === 1 ? [input.levelName] : buildClassNames(input.levelName, count, input.style)
  const names = excludeExistingNames(wanted, input.existingNames)
  return { names, alreadyExist: wanted.length > 0 && names.length === 0, usesNamingStyle }
}

export function describeCreateClassesLabel(classCount: number) {
  if (classCount <= 0) return 'Créer les classes'
  return classCount === 1 ? 'Créer la classe' : `Créer ${classCount} classes`
}

export type ClassroomCapacity = {
  enrolled: number
  max: number | null
  isFull: boolean
  /** Largeur CSS de la jauge (« 40% »), ou null sans effectif maximum. */
  barWidth: string | null
}

export function describeClassroomCapacity(enrolled: number, max: number | null): ClassroomCapacity {
  if (!max) return { enrolled, max: null, isFull: false, barWidth: null }
  return { enrolled, max, isFull: enrolled >= max, barWidth: `${Math.min(100, Math.round((enrolled / max) * 100))}%` }
}
