// scripts/generate/api/sync.ts
// Régénère .api/ pour TOUS les services (database/ ou actions/). Équivaut à `generate:api <tous les services>`.
import { execSync } from "node:child_process";
import { ROOT } from "../utils/root";
import { collectServiceDirs, toServiceId } from "../utils/services";

const services = collectServiceDirs().map(toServiceId);
if (!services.length) {
  console.error("Aucun service éligible trouvé.");
  process.exit(1);
}
console.log(`\n sync-api — ${services.length} services détectés\n`);
services.forEach((s) => console.log(`  · ${s}`));
console.log();
execSync(`npx tsx scripts/generate/api/api.ts ${services.join(" ")}`, { stdio: "inherit", cwd: ROOT });
