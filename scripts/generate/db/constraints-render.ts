// scripts/generate/db/constraints-render.ts
// Produit le texte du module généré src/generated/db-constraints.ts (pur, testable) :
//   DATABASE_CONSTRAINTS  : nom → nom, référençable (uniques + clés étrangères)
//   CONSTRAINT_ERROR      : nom de contrainte UNIQUE → message affiché par tryConstraint
import { toKeyedNames } from './render.ts'

export type ConstraintNames = {
  uniques: readonly string[]
  foreignKeys: readonly string[]
}

const sortedUnique = (names: readonly string[]) => [...new Set(names)].sort()

/** Message par défaut d'une contrainte unique, selon la forme de son nom. */
export function defaultConstraintMessage(name: string): string {
  if (/^\w+_schoolId_name_key$/.test(name)) return 'Ce nom existe déjà dans cette école'
  if (/^\w+_id_schoolId_key$/.test(name) || /^\w+_schoolId_\w+_key$/.test(name)) {
    return 'Cette valeur existe déjà dans cette école'
  }
  return 'Cette valeur est déjà utilisée'
}

/** Messages finaux = défauts + surcharges. Une surcharge vers une contrainte inconnue est une erreur. */
export function buildConstraintMessages(
  uniques: readonly string[],
  overrides: Readonly<Record<string, string>> = {},
): Record<string, string> {
  const names = sortedUnique(uniques)
  const unknown = Object.keys(overrides).filter((k) => !names.includes(k))
  if (unknown.length) {
    throw new Error(`Surcharge(s) vers des contraintes inexistantes : ${unknown.join(', ')}`)
  }
  return Object.fromEntries(names.map((n) => [n, overrides[n] ?? defaultConstraintMessage(n)]))
}

export function renderConstraintsModule(
  { uniques, foreignKeys }: ConstraintNames,
  source: string,
  overrides: Readonly<Record<string, string>> = {},
): string {
  const names = {
    UNIQUES: toKeyedNames(sortedUnique(uniques)),
    FOREIGN_KEYS: toKeyedNames(sortedUnique(foreignKeys)),
  }
  const messages = buildConstraintMessages(uniques, overrides)
  return [
    '// ⚠️ Fichier généré par scripts/generate/db/constraints.ts — ne pas modifier à la main.',
    `// Source : ${source}`,
    '// Messages : défauts du générateur + surcharges de src/config/constraint-messages.ts',
    '/* eslint-disable */',
    '',
    `export const DATABASE_CONSTRAINTS = ${JSON.stringify(names, null, 2)} as const`,
    '',
    `export const CONSTRAINT_ERROR = ${JSON.stringify(messages, null, 2)} as const`,
    '',
    'export type DatabaseConstraints = typeof DATABASE_CONSTRAINTS',
    '',
  ].join('\n')
}
