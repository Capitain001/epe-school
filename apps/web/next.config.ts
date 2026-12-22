import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Build autonome : `.next/standalone` contient un server.js et ses seules dépendances, embarqués
  // avec un runtime dans l'application desktop (le hub). La racine de traçage est celle du monorepo
  // (les dépendances sont hissées dans /node_modules) ; server.js se retrouve sous apps/web/.
  output: "standalone",
  outputFileTracingRoot: path.join(process.cwd(), "../.."),
  // Hub d'école (DB_DRIVER=pglite) : PGlite charge ses .wasm depuis node_modules,
  // et les .sql sont lus sur disque au démarrage.
  serverExternalPackages: ["@electric-sql/pglite", "pglite-prisma-adapter"],
  outputFileTracingIncludes: {
    "/**": [
      "./prisma/migrations/**",
      "./prisma/post-migrate/*.sql",
      // Polices TTF embarquées hors ligne pour la génération PDF (T3)
      "./assets/fonts/*.ttf",
      // .wasm, .data et extensions (btree_gist…) lus dynamiquement par PGlite : non repérés par le traçage
      "../../node_modules/@electric-sql/pglite/dist/**/*",
      "./node_modules/@electric-sql/pglite/dist/**/*",
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
