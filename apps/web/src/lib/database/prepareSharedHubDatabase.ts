// src/lib/database/prepareSharedHubDatabase.ts
import path from "node:path";
import { applyHubDatabaseSetup } from "./applyHubDatabaseSetup";
import { getSharedPgliteDatabase } from "./openPgliteDatabase";
import { resolveDatabaseDriver } from "./resolveDatabaseDriver";

export async function prepareSharedHubDatabase(): Promise<void> {
  const config = resolveDatabaseDriver(process.env);
  if (config.driver !== "pglite") return;
  await applyHubDatabaseSetup(getSharedPgliteDatabase(config.dataDir), path.join(process.cwd(), "prisma"));
}
