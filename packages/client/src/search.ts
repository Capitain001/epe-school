const strip = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Filtre local : tous les mots tapés doivent se retrouver (sans accent, sans casse) dans l'une des valeurs. */
export function matchesQuery(query: string, ...values: (string | null | undefined)[]): boolean {
  const words = strip(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const haystack = strip(values.filter(Boolean).join(' '))
  return words.every((word) => haystack.includes(word))
}
