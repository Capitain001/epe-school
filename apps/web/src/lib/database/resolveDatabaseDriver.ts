// src/lib/database/resolveDatabaseDriver.ts
// Choix du driver selon l'environnement : Postgres (cloud) ou PGlite (hub d'école).

export type DatabaseDriverConfig =
  | { driver: "pg"; connectionString: string }
  | { driver: "pglite"; dataDir: string };

export function resolveDatabaseDriver(env: Record<string, string | undefined>): DatabaseDriverConfig {
  const driver = env.DB_DRIVER ?? "pg";

  if (driver === "pg") return { driver, connectionString: env.DATABASE_URL ?? "" };

  if (driver === "pglite") {
    // Pas de dossier par défaut : une base créée au mauvais endroit passerait pour une perte de données.
    if (!env.PGLITE_DATA_DIR) throw new Error("PGLITE_DATA_DIR est requis quand DB_DRIVER=pglite");
    return { driver, dataDir: env.PGLITE_DATA_DIR };
  }

  throw new Error(`DB_DRIVER inconnu : ${driver} (attendu : pg ou pglite)`);
}
