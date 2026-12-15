import type { LocalDatabase } from './localDatabase.types.ts'
import { LOCAL_MIGRATIONS } from './localMigrations.ts'

/** Applique les migrations manquantes ; la version est gardée dans `PRAGMA user_version`. */
export async function upgradeLocalSchema(db: LocalDatabase) {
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
