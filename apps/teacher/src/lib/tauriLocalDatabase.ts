// Base SQLite de l'appareil, servie par les commandes Tauri (src-tauri/src/local_database.rs).
import { upgradeLocalSchema, type LocalDatabase, type SqlStatement } from '@epe/local-db'
import { invoke } from '@tauri-apps/api/core'

const openedDatabases = new Map<string, Promise<LocalDatabase>>()

/** Ouvre et migre une base locale une seule fois par nom (évite la course StrictMode). */
export function openTauriLocalDatabase(database: string): Promise<LocalDatabase> {
  const existing = openedDatabases.get(database)
  if (existing) return existing

  const opening = (async () => {
    const db: LocalDatabase = {
      query: <TRow>(statement: SqlStatement) => invoke<TRow[]>('query_local_database', { database, statement }),
      runInTransaction: (statements) => invoke<void>('run_local_transaction', { database, statements }),
    }
    await upgradeLocalSchema(db)
    return db
  })().catch((error) => {
    openedDatabases.delete(database)
    throw error
  })

  openedDatabases.set(database, opening)
  return opening
}
