// Règles pures du compte de connexion (testables sans base de données).

/**
 * Projection du profil vers Better Auth : `AuthUser.name` est obligatoire pour la bibliothèque,
 * mais l'identité reste portée par User (prénom + nom). Sens unique profil → auth, un seul format.
 * `fallback` (ex. l'email) évite un nom vide pour une personne sans nom de famille.
 */
export function formatAuthName(person: { firstName: string; lastName: string }, fallback: string) {
  const name = [person.firstName, person.lastName]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' ')
  return name || fallback
}
