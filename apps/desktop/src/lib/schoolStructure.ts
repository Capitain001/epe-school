// Structure d'une école : modèles de niveaux et de matières, noms de classes, listes saisies. Fonctions pures.

export const CYCLE_PRESETS = [
  { name: 'Primaire', levels: ['CP1', 'CP2', 'CE1', 'CE2', 'CM1', 'CM2'] },
  { name: 'Collège', levels: ['6e', '5e', '4e', '3e'] },
  { name: 'Lycée', levels: ['2nde', '1ère', 'Tle'] },
] as const

/** Séries du lycée proposées au départ ; l'école les modifie, en retire ou en ajoute (une série appartient à l'école, pas à un niveau). */
export const SERIES_PRESETS = [
  { name: 'A4', description: 'Lettres et langues' },
  { name: 'C', description: 'Mathématiques et sciences physiques' },
  { name: 'D', description: 'Mathématiques et sciences de la vie et de la Terre' },
] as const

export const SUBJECT_PRESETS = [
  'Français', 'Mathématiques', 'Anglais', 'Histoire-Géographie', 'Sciences de la vie et de la Terre',
  'Physique-Chimie', 'Éducation civique et morale', 'Éducation physique et sportive', 'Arts plastiques', 'Informatique',
] as const

const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()

/** Noms séparés par retour à la ligne, virgule ou point-virgule ; sans doublon (accents et casse ignorés). */
export function parseNameList(text: string): string[] {
  const seen = new Set<string>()
  const names: string[] = []
  for (const raw of text.split(/[\n,;]+/)) {
    const name = raw.trim().replace(/\s+/g, ' ')
    if (!name || seen.has(normalize(name))) continue
    seen.add(normalize(name))
    names.push(name)
  }
  return names
}

/** Retire les noms déjà présents (accents et casse ignorés). */
export function excludeExistingNames(names: string[], existing: string[]): string[] {
  const taken = new Set(existing.map(normalize))
  return names.filter((name) => !taken.has(normalize(name)))
}

/** « 6e A », « 6e B »… (lettres) ou « 6e 1 », « 6e 2 »… (numéros). */
export function buildClassNames(gradeName: string, count: number, style: 'LETTERS' | 'NUMBERS' = 'LETTERS'): string[] {
  const total = Math.max(0, Math.min(Math.floor(count), 26))
  return Array.from({ length: total }, (_, i) => `${gradeName} ${style === 'LETTERS' ? String.fromCharCode(65 + i) : i + 1}`)
}

/** Nom affichable d'un enseignant ; le courriel si le nom n'est pas renseigné. */
export const describeTeacher = (teacher: { user: { firstName: string | null; lastName: string | null; email: string | null } }) =>
  [teacher.user.firstName, teacher.user.lastName].filter(Boolean).join(' ') || teacher.user.email || 'Sans nom'
