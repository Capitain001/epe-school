# EPE local database

This package provides the offline attendance database and outbox for the native
mobile app. The database is encrypted with SQLCipher; its passphrase is created
once and kept by the Capacitor SQLite plugin's native secure store.

Open one database per signed-in user and active school:

```ts
import { buildLocalDatabaseName } from '@epe/local-db'
import { openCapacitorLocalDatabase } from '@epe/local-db/capacitor'

const db = await openCapacitorLocalDatabase(
  buildLocalDatabaseName(userId, schoolId),
)
```

On sign-out or when switching users, close the current database and discard the
app's reference to it:

```ts
import { buildLocalDatabaseName } from '@epe/local-db'
import { closeCapacitorLocalDatabase } from '@epe/local-db/capacitor'

await closeCapacitorLocalDatabase(buildLocalDatabaseName(userId, schoolId))
```

The mobile app must install Capacitor 8, run `npx cap sync`, and enable
`CapacitorHttp` if its API requests need to bypass WebView CORS restrictions.
Pull the roster while online before starting offline attendance; it also loads
the current server versions used to reject stale edits safely.
This repository does not currently contain a Capacitor app shell, so native
encryption and device behavior still need verification on Android and iOS.
