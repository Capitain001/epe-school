// src/lib/database/prepareSharedHubDatabase.ts
import path from "node:path";
import { applyHubDatabaseSetup } from "./applyHubDatabaseSetup";
import { getSharedPgliteDatabase } from "./openPgliteDatabase";
import { ensureDefaultPlans } from "./defaultPlans";
import { resolveDatabaseDriver } from "./resolveDatabaseDriver";

export async function prepareSharedHubDatabase(): Promise<void> {
  const config = resolveDatabaseDriver(process.env);
  if (config.driver !== "pglite") return;
  await applyHubDatabaseSetup(getSharedPgliteDatabase(config.dataDir), path.join(process.cwd(), "prisma"));
  // Hub neuf : sans plan STARTER, aucune école ne peut s'inscrire
  const { prisma } = await import("@/lib/prisma");
  await ensureDefaultPlans(prisma);
}
