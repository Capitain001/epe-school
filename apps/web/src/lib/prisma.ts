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

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
