// scripts/generate/service/config.ts
// Constantes du générateur de service. Un seul endroit à adapter si les conventions changent.
import path from 'node:path'
import { ROOT } from '../utils/root'

export const CACHE_KEY_FILE = path.join(ROOT, 'src', 'cache', 'server', 'key.ts')
export const CACHE_GRAPH_FILE = path.join(ROOT, 'src', 'cache', 'server', 'graph.ts')

/** Marqueur de key.ts : les nouvelles entrées s'insèrent juste avant. */
export const KEY_MARKER = /^\s*\/\/ ⚠ À ÉTENDRE/m

export const LIFE_MAP = { short: 'SHORT', medium: undefined, long: 'LONG', max: 'MAX' } as const
export type LifeOption = keyof typeof LIFE_MAP

/** Rôles par défaut des actions générées (à remplacer par { permission } si besoin). */
export const DEFAULT_ROLES = ["'ADMIN'", "'DIRECTOR'"]
