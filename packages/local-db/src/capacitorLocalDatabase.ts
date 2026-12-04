import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite'
import { Capacitor } from '@capacitor/core'
import { LOCAL_MIGRATIONS } from './localMigrations.ts'
import type { LocalDatabase, SqlStatement } from './localDatabase.types.ts'

const sqlite = new SQLiteConnection(CapacitorSQLite)
let encryptionSecretInitialization: Promise<void> | undefined

function assertNativePlatform() {
  if (!Capacitor.isNativePlatform()) {
    throw new Error('La base locale chiffrée nécessite une plateforme native iOS ou Android')
  }
}

async function ensureEncryptionSecret() {
  if (!encryptionSecretInitialization) {
    const initialization = (async () => {
      const { result } = await CapacitorSQLite.isSecretStored()
      if (!result) {
        const bytes = crypto.getRandomValues(new Uint8Array(32))
        const passphrase = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
        await CapacitorSQLite.setEncryptionSecret({ passphrase })
      }
    })()
    encryptionSecretInitialization = initialization
  }

  try {
    await encryptionSecretInitialization
  } catch (error) {
    encryptionSecretInitialization = undefined
    throw error
  }
}

export async function openCapacitorLocalDatabase(name: string): Promise<LocalDatabase> {
  assertNativePlatform()
  await ensureEncryptionSecret()

  const version = LOCAL_MIGRATIONS.at(-1)!.toVersion
  await sqlite.addUpgradeStatement(name, LOCAL_MIGRATIONS)

  await sqlite.checkConnectionsConsistency()
  const isOpen = (await sqlite.isConnection(name, false)).result
  const connection = isOpen
    ? await sqlite.retrieveConnection(name, false)
    : await sqlite.createConnection(name, true, 'secret', version, false)
  await connection.open()

  return {
    async query<TRow>({ sql, values }: SqlStatement) {
      const result = await connection.query(sql, values)
      return (result.values ?? []) as TRow[]
    },
    async runInTransaction(statements: SqlStatement[]) {
      await connection.executeSet(
        statements.map(({ sql, values }) => ({ statement: sql, values })),
        true,
      )
    },
  }
}

export async function closeCapacitorLocalDatabase(name: string): Promise<void> {
  assertNativePlatform()
  await sqlite.checkConnectionsConsistency()
  if ((await sqlite.isConnection(name, false)).result) {
    await sqlite.closeConnection(name, false)
  }
}
