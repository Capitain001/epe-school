# @epe/local-db

Base locale et file d'attente de l'appel hors ligne. Le paquet ne dépend d'aucune plateforme :
il travaille sur le contrat `LocalDatabase` (`query`, `runInTransaction`).

- Implémentations : commandes Tauri (`apps/desktop/src/lib/tauriLocalDatabase.ts`, SQLite via `crates/local-sqlite`) ; `node:sqlite` dans les tests.
- Une base par (utilisateur, école) : `buildLocalDatabaseName(userId, schoolId)`.
- À l'ouverture : `upgradeLocalSchema(db)`.
- Synchro : `synchronizeAttendance(db, apiFetch, schoolId, date)` envoie la file (`/api/sync/attendance`) puis recharge les effectifs (`/api/sync/roster`).
- **La base n'est pas chiffrée** pour l'instant (l'ancienne version Capacitor utilisait SQLCipher).
