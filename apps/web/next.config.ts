import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Hub d'école (DB_DRIVER=pglite) : PGlite charge ses .wasm depuis node_modules,
  // et les .sql sont lus sur disque au démarrage.
  serverExternalPackages: ["@electric-sql/pglite", "pglite-prisma-adapter"],
  outputFileTracingIncludes: { "/**": ["./prisma/migrations/**", "./prisma/post-migrate/*.sql"] },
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
