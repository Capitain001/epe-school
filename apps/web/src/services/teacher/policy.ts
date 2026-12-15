// Règles pures du domaine enseignant (testables sans base de données).

// Sans caractères ambigus (0/O, 1/l/I) : le mot de passe est dicté ou recopié à la main.
const PASSWORD_ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const TEMPORARY_PASSWORD_LENGTH = 12

export function generateTemporaryPassword(length = TEMPORARY_PASSWORD_LENGTH) {
  // Rejet des valeurs hors du plus grand multiple de l'alphabet : pas de biais modulo.
  const limit = 256 - (256 % PASSWORD_ALPHABET.length)
  let password = ''
  while (password.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length))) {
      if (byte < limit && password.length < length) password += PASSWORD_ALPHABET[byte % PASSWORD_ALPHABET.length]
    }
  }
  return password
}
