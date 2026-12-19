// src/lib/database/openPgliteDatabase.ts
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";

// Par défaut Postgres alloue shared_buffers=128MB, ce qui fait gonfler la mémoire WASM
// de 128 Mo (minimum compilé) à ~191 Mo. Ces bornes suffisent pour un hub d'école LAN.
const HUB_PGLITE_START_PARAMS = [
  ...PGlite.defaultStartParams,
  "-c", "shared_buffers=8MB",
  "-c", "work_mem=2MB",
  "-c", "maintenance_work_mem=8MB",
  "-c", "temp_buffers=2MB",
];

export function openPgliteDatabase(dataDir: string): PGlite {
  return new PGlite(dataDir, {
    extensions: { btree_gist },
    startParams: HUB_PGLITE_START_PARAMS,
  });
}

// PGlite n'accepte qu'une instance par dossier : partagée entre instrumentation et routes
// (bundles distincts), d'où globalThis.
const globalForPglite = globalThis as unknown as { pgliteDatabase?: PGlite };

export function getSharedPgliteDatabase(dataDir: string): PGlite {
  return (globalForPglite.pgliteDatabase ??= openPgliteDatabase(dataDir));
}
