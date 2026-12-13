// src/lib/database/openPgliteDatabase.ts
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";

export function openPgliteDatabase(dataDir: string): PGlite {
  return new PGlite(dataDir, { extensions: { btree_gist } });
}

// PGlite n'accepte qu'une instance par dossier : partagée entre instrumentation et routes
// (bundles distincts), d'où globalThis.
const globalForPglite = globalThis as unknown as { pgliteDatabase?: PGlite };

export function getSharedPgliteDatabase(dataDir: string): PGlite {
  return (globalForPglite.pgliteDatabase ??= openPgliteDatabase(dataDir));
}
