// Règles pures du thème (testables sans navigateur).
export type ThemeMode = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

export const THEME_MODES: readonly ThemeMode[] = ['system', 'light', 'dark']
export const THEME_STORAGE_KEY = 'epe.theme'

/** Valeur lue du stockage : tout ce qui n'est pas un mode connu retombe sur « automatique ». */
export function parseThemeMode(raw: unknown): ThemeMode {
  return THEME_MODES.includes(raw as ThemeMode) ? (raw as ThemeMode) : 'system'
}

/** Thème réellement affiché : « automatique » suit le réglage du système. */
export function resolveTheme(mode: ThemeMode, systemPrefersDark: boolean): ResolvedTheme {
  if (mode === 'system') return systemPrefersDark ? 'dark' : 'light'
  return mode
}
