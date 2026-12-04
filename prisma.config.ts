// prisma.config.ts
// Config Prisma v7 multi-schema : les modèles sont découpés en plusieurs
// fichiers .prisma sous prisma/schemas/ — un fichier par domaine métier.
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schemas/",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx --env-file=.env prisma/seed.ts",
  },
  datasource: {
    // DIRECT_URL = connexion directe (migrations) ; DATABASE_URL = pooler (runtime).
    // Fallback local pour permettre `prisma generate` / `prisma validate` sans .env.
    url:
      process.env.DIRECT_URL ??
      process.env.DATABASE_URL ??
      "postgresql://postgres:postgres@localhost:5432/epe_school?schema=public",
  },
});
