import type { LocalDatabase } from './localDatabase.types.ts'
import { countPendingOutboxOperations } from './attendanceSheetQueries.ts'
import { pullIncrementalSync, pushPendingAttendances, type ApiFetch } from './attendanceSync.ts'

/**
 * Envoie toute la file (par lots de 50) puis tire les changements incrémentaux (`since=seq`).
 * L'envoi passe en premier : le rechargement ne doit pas précéder les saisies locales.
 */
export async function synchronizeAttendance(db: LocalDatabase, apiFetch: ApiFetch, schoolId: string) {
  let remaining = await countPendingOutboxOperations(db)
  while (remaining > 0) {
    await pushPendingAttendances(db, apiFetch, schoolId)
    const next = await countPendingOutboxOperations(db)
    // Aucune progression (panne côté serveur) : on réessaiera au prochain cycle
    if (next >= remaining) break
    remaining = next
  }
  await pullIncrementalSync(db, apiFetch, schoolId)
}
