// src/instrumentation.ts
// Exécuté une fois au démarrage du serveur, avant la première requête.
const mo = (n: number) => Math.round(n / 1024 / 1024);

function startHubMemoryMonitor() {
  const globalForMonitor = globalThis as unknown as { __hubMemInterval?: ReturnType<typeof setInterval> };
  if (globalForMonitor.__hubMemInterval) return;

  const logMemory = () => {
    const m = process.memoryUsage();
    console.log(
      `[mem] rss=${mo(m.rss)} Mo | js=${mo(m.heapUsed)} Mo | ` +
      `wasm+buffers=${mo(m.arrayBuffers)} Mo | external=${mo(m.external)} Mo | ` +
      `reste=${mo(m.rss - m.heapTotal - m.external)} Mo`
    );
  };

  logMemory();
  const interval = setInterval(logMemory, 10_000);
  interval.unref();
  globalForMonitor.__hubMemInterval = interval;
}

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.DB_DRIVER !== "pglite") return;
  startHubMemoryMonitor();
  const { prepareSharedHubDatabase } = await import("@/lib/database/prepareSharedHubDatabase");
  await prepareSharedHubDatabase();
  const { startFileReplicationLoop } = await import("@/modules/document/startFileReplicationLoop");
  startFileReplicationLoop();
  const { startCloudReplicationLoop } = await import("@/modules/sync/startCloudReplicationLoop");
  startCloudReplicationLoop();
}
