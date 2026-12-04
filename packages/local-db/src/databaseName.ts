/** Une base par (utilisateur, école) : aucune fuite au changement de compte ou d'école. */
export function buildLocalDatabaseName(userId: string, schoolId: string) {
  return `epe_${userId}_${schoolId}`
}
