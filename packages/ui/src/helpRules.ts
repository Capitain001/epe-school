// Contenu d'aide : types et recherche pures. Les textes eux-mêmes vivent dans des fichiers de contenu par application.

export type HelpEntry = {
  /** Titre de l'aide (en-tête du panneau ou du dialogue). */
  title: string
  /** Définition en une ou deux phrases, pour le popover. */
  short: string
  /** Explication longue, un paragraphe par élément. */
  paragraphs: readonly string[]
  /** Liste facultative après les paragraphes (statuts, cas particuliers…). */
  items?: readonly string[]
}

export type HelpCatalog = Readonly<Record<string, HelpEntry>>

/** Entrée du catalogue, ou null si la clé n'existe pas (le composant n'affiche alors rien plutôt que de planter). */
export function getHelpEntry(catalog: HelpCatalog, key: string): HelpEntry | null {
  return Object.hasOwn(catalog, key) ? catalog[key] : null
}

/** Clés dont l'entrée est incomplète (titre, résumé ou paragraphes vides) : à vérifier dans les tests du catalogue. */
export function findIncompleteHelpEntries(catalog: HelpCatalog): string[] {
  return Object.entries(catalog)
    .filter(([, entry]) => !entry.title.trim() || !entry.short.trim() || entry.paragraphs.length === 0 || entry.paragraphs.some((p) => !p.trim()))
    .map(([key]) => key)
}
