import type { LocalDatabase } from './localDatabase.types.ts'
import { LOCAL_MIGRATIONS } from './localMigrations.ts'

const upgradesInFlight = new WeakMap<LocalDatabase, Promise<void>>()

/** Applique les migrations manquantes ; la version est gardée dans `PRAGMA user_version`. */
export function upgradeLocalSchema(db: LocalDatabase): Promise<void> {
  const previous = upgradesInFlight.get(db) ?? Promise.resolve()
  const next = previous.catch(() => undefined).then(() => runMigrations(db))
  upgradesInFlight.set(db, next)
  return next.finally(() => {
    if (upgradesInFlight.get(db) === next) upgradesInFlight.delete(db)
  })
}

async function runMigrations(db: LocalDatabase) {
  const [row] = await db.query<{ user_version: number }>({ sql: 'PRAGMA user_version', values: [] })
  const current = row?.user_version ?? 0

  for (const { toVersion, statements } of LOCAL_MIGRATIONS) {
    if (toVersion <= current) continue
    await db.runInTransaction([
      ...statements.map((sql) => ({ sql, values: [] })),
      { sql: `PRAGMA user_version = ${toVersion}`, values: [] },
    ])
  }
}
