// src/instrumentation.ts
// Exécuté une fois au démarrage du serveur, avant la première requête.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.DB_DRIVER !== "pglite") return;
  const { prepareSharedHubDatabase } = await import("@/lib/database/prepareSharedHubDatabase");
  await prepareSharedHubDatabase();
}
