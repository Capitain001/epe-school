// src/lib/prisma.ts
// Singleton Prisma — adapter pg (cloud) ou PGlite (hub d'école), selon DB_DRIVER.
// Le client est généré dans src/generated/prisma/ (gitignored) via `bun run prisma:generate`.
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaPGlite } from "pglite-prisma-adapter";
import { getSharedPgliteDatabase } from "@/lib/database/openPgliteDatabase";
import { resolveDatabaseDriver } from "@/lib/database/resolveDatabaseDriver";

function createPrismaClient() {
  const config = resolveDatabaseDriver(process.env);
  const adapter =
    config.driver === "pglite"
      ? new PrismaPGlite(getSharedPgliteDatabase(config.dataDir))
      : new PrismaPg({ connectionString: config.connectionString });
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// Partagé aussi en production : en build Next.js standalone, instrumentation et routes vivent
// dans des bundles distincts ; sans globalThis, chaque bundle instancie son propre PrismaClient.
export const prisma = (globalForPrisma.prisma ??= createPrismaClient());
