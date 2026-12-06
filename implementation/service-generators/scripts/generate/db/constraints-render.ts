// scripts/generate/db/constraints-render.ts
// Produit le texte du module généré src/generated/db-constraints.ts (pur, testable).
//   DATABASE_CONSTRAINTS.FOREIGN_KEYS.ACADEMIC_YEAR_SCHOOL_ID_FKEY === 'AcademicYear_schoolId_fkey'
import { toKeyedNames } from './render.ts'

export type ConstraintNames = {
  uniques: readonly string[]
  foreignKeys: readonly string[]
}

const sortedUnique = (names: readonly string[]) => [...new Set(names)].sort()

export function renderConstraintsModule({ uniques, foreignKeys }: ConstraintNames, source: string): string {
  const shape = {
    UNIQUES: toKeyedNames(sortedUnique(uniques)),
    FOREIGN_KEYS: toKeyedNames(sortedUnique(foreignKeys)),
  }
  return [
    '// ⚠️ Fichier généré par scripts/generate/db/constraints.ts — ne pas modifier à la main.',
    `// Source : ${source}`,
    '/* eslint-disable */',
    '',
    `export const DATABASE_CONSTRAINTS = ${JSON.stringify(shape, null, 2)} as const`,
    '',
    'export type DatabaseConstraints = typeof DATABASE_CONSTRAINTS',
    '',
  ].join('\n')
}
