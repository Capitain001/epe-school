# RPC : backend Next.js → clients (Tauri, apk)

Les clients n'importent ni Prisma ni les server actions : ils appellent `POST /api/rpc/<action>` (JSON, `Authorization: Bearer`).

| Fichier | Rôle |
|---|---|
| `apps/web/src/lib/rpc/actions.ts` | Allowlist `ACTIONS` (52 actions) ; absente = 404 |
| `apps/web/src/lib/rpc/handle.ts` | Transport pur : 404/401/400/500, CORS (origines Tauri + `RPC_ALLOWED_ORIGINS`) |
| `apps/web/src/lib/rpc/contract.ts` | Type `ApiClient` dérivé des signatures serveur |
| `apps/web/src/app/api/rpc/[action]/route.ts` | Route Next ; session Better Auth (Bearer déjà activé) |
| `packages/rpc` | `createRpcClient` : Bearer, refresh unique sur 401, `NetworkError`, dates ISO reconstruites |
| `packages/types` | Types partagés, sans Prisma |

Règles : une entrée unique (objet) par action ; `schoolId` jamais lu du client (école active de la session) ; une action publique s'ajoute explicitement à `PUBLIC_ACTIONS`. `NetworkError` signale « hôte injoignable » : le client écrit alors dans l'outbox locale.

Tests : `bun run test:rpc` (apps/web), `bun run test` (packages/rpc).
