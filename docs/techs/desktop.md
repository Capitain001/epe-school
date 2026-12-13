# apps/desktop (Tauri v2)

Client léger : Vite + React 19 + Tailwind v4, aucun accès Prisma. Il parle à un hub (LAN) ou au cloud via `@epe/rpc`.

- Écrans : adresse du serveur → connexion (Better Auth, jeton `set-auth-token`) → choix d'école → classes (premier écran RPC, `getClassroomsAction`).
- `src/lib/http.ts` : dans Tauri, `fetch` passe par `@tauri-apps/plugin-http` (Rust : pas de CORS, en-têtes lisibles) ; navigateur = fetch natif (CORS à configurer pour `vite dev` seul).
- `src/lib/api.ts` : type `ApiClient` importé du contrat serveur (alias `@web/*`, type seul). Un 401 efface la session.
- `src/lib/session.ts` : hub + jeton en `localStorage` — **provisoire**, à remplacer par un stockage sécurisé.
- Hub : définir `BETTER_AUTH_URL` sur l'adresse LAN du serveur ; `RPC_ALLOWED_ORIGINS` pour les origines hors Tauri.
- Rust : workspace Cargo racine (`apps/*/src-tauri`) ; `tauri dev` / `tauri build` depuis `apps/desktop` (icônes provisoires : `bun tauri icon <png>`).

Non vérifié ici : compilation Rust (pas de toolchain dans le bac à sable), `ts:check` complet (dépend de `prisma generate`), exécution contre un vrai serveur.
