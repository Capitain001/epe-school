// scripts/generate/db/render.ts
// Helpers purs : noms de contraintes → objet clé CONSTANT_CASE → nom (référençable).
//   AcademicYear_schoolId_name_key → ACADEMIC_YEAR_SCHOOL_ID_NAME_KEY
export function toConstantCase(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toUpperCase()
}

export function toKeyedNames(names: readonly string[]): Record<string, string> {
  const keyed: Record<string, string> = {}
  for (const name of names) {
    const key = toConstantCase(name)
    if (key in keyed && keyed[key] !== name) {
      throw new Error(`Collision de clé « ${key} » entre « ${keyed[key]} » et « ${name} ».`)
    }
    keyed[key] = name
  }
  return keyed
}
