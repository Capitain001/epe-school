import { useSyncExternalStore } from 'react'
import { parseThemeMode, resolveTheme, THEME_STORAGE_KEY, type ThemeMode } from './themeRules.ts'

export type { ThemeMode } from './themeRules.ts'

let mode: ThemeMode = 'system'
const listeners = new Set<() => void>()
const media = () => window.matchMedia('(prefers-color-scheme: dark)')

function apply() {
  document.documentElement.dataset.theme = resolveTheme(mode, media().matches)
}

/** À appeler une fois, avant le premier rendu : applique le thème gardé et suit le système en mode automatique. */
export function initTheme() {
  try {
    mode = parseThemeMode(localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    mode = 'system'
  }
  apply()
  media().addEventListener('change', () => mode === 'system' && apply())
}

export function setThemeMode(next: ThemeMode) {
  mode = next
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next)
  } catch {
    /* préférence non gardée : valable jusqu'à la fermeture */
  }
  apply()
  listeners.forEach((listener) => listener())
}

export function useThemeMode(): ThemeMode {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    () => mode,
  )
}
