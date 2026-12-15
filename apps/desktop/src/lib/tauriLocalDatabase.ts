// Base SQLite de l'appareil, servie par les commandes Tauri (src-tauri/src/local_database.rs).
import { upgradeLocalSchema, type LocalDatabase, type SqlStatement } from '@epe/local-db'
import { invoke } from '@tauri-apps/api/core'

export async function openTauriLocalDatabase(database: string): Promise<LocalDatabase> {
  const db: LocalDatabase = {
    query: <TRow>(statement: SqlStatement) => invoke<TRow[]>('query_local_database', { database, statement }),
    runInTransaction: (statements) => invoke<void>('run_local_transaction', { database, statements }),
  }
  await upgradeLocalSchema(db)
  return db
}
