# apps/desktop (Tauri v2)

Client léger : Vite + React 19 + Tailwind v4, aucun accès Prisma. Il parle à un hub (LAN) ou au cloud via `@epe/rpc`.

- Écrans : adresse du serveur → connexion (Better Auth, jeton `set-auth-token`) → choix d'école → classes (premier écran RPC, `getClassroomsAction`).
- `src/lib/http.ts` : dans Tauri, `fetch` passe par `@tauri-apps/plugin-http` (Rust : pas de CORS, en-têtes lisibles) ; navigateur = fetch natif (CORS à configurer pour `vite dev` seul).
- `src/lib/api.ts` : type `ApiClient` importé du contrat serveur (alias `@web/*`, type seul). Un 401 efface la session.
- `src/lib/session.ts` : hub et école en `localStorage` ; jeton dans le coffre du système (`src-tauri/src/session_token.rs`, crate `keyring` 4). Règles pures et testées dans `sessionRules.ts` (`bun test src` depuis `apps/desktop`). Android demandera un autre stockage.
- Appel hors ligne : `AttendanceScreen` lit et écrit uniquement dans la base SQLite de l'appareil (`src-tauri/src/local_database.rs` → `crates/local-sqlite`, une base par utilisateur et école, sous `<app_data>/local/`, **non chiffrée**). La file d'attente et la synchro sont dans `packages/local-db` ; envoi à chaque saisie puis toutes les 15 s.
- Données de test sur un hub : fermer l'application, puis `seed:demo` avec `DB_DRIVER=pglite` et `PGLITE_DATA_DIR=<app_data>/hub/data` (séances du lundi au vendredi).
- Quitter le hub de cet appareil pour un autre serveur l'arrête (les autres appareils sont alors coupés) ; la déconnexion le laisse tourner.
- Hub : définir `BETTER_AUTH_URL` sur l'adresse LAN du serveur ; `RPC_ALLOWED_ORIGINS` pour les origines hors Tauri.
- Rust : workspace Cargo racine (`apps/*/src-tauri`) ; `tauri dev` / `tauri build` depuis `apps/desktop` (icônes provisoires : `bun tauri icon <png>`).

Non vérifié ici : compilation Rust (pas de toolchain dans le bac à sable), `ts:check` complet (dépend de `prisma generate`), exécution contre un vrai serveur.
