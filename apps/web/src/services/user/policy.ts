// Règles pures sur les mots de passe (testables sans base de données).

export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 128

/** Message d'erreur, ou null si le mot de passe est acceptable. */
export function validatePasswordShape(password: string) {
  if (password.length < PASSWORD_MIN_LENGTH) return `Le mot de passe doit contenir au moins ${PASSWORD_MIN_LENGTH} caractères`
  if (password.length > PASSWORD_MAX_LENGTH) return `Le mot de passe ne peut pas dépasser ${PASSWORD_MAX_LENGTH} caractères`
  return null
}

/** Le nouveau mot de passe doit réellement remplacer l'ancien (provisoire ou fixé par l'école). */
export function validatePasswordChange(currentPassword: string, newPassword: string) {
  const shape = validatePasswordShape(newPassword)
  if (shape) return shape
  if (newPassword === currentPassword) return 'Le nouveau mot de passe doit être différent de l’actuel'
  return null
}
