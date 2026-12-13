// scripts/hub/prepareHubDatabase.ts
// Crée ou met à niveau la base PGlite du hub. Lancer depuis apps/web, serveur arrêté :
//   PGLITE_DATA_DIR=.hub-data bun run hub:db:prepare
import path from "node:path";
import { applyHubDatabaseSetup } from "../../src/lib/database/applyHubDatabaseSetup.ts";
import { openPgliteDatabase } from "../../src/lib/database/openPgliteDatabase.ts";

async function prepareHubDatabase() {
  const dataDir = process.env.PGLITE_DATA_DIR;
  if (!dataDir) throw new Error("PGLITE_DATA_DIR est requis");

  const db = openPgliteDatabase(dataDir);
  try {
    const applied = await applyHubDatabaseSetup(db, path.join(process.cwd(), "prisma"));
    console.log(applied.length ? `Appliqué : ${applied.join(", ")}` : "Base déjà à jour");
  } finally {
    await db.close();
  }
}

prepareHubDatabase().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
