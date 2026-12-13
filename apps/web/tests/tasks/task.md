Applique le patch `hub-sidecar-step8.patch` et valide l'étape 8 sur Windows :

1. Vérifie `git status` et `git log -n 6 --oneline`, puis applique `hub-sidecar-step8.patch` avec `git am` (avec `--3way` si un conflit survient).
2. Vérifie la compilation Rust du workspace : `cargo check --workspace` (en vérifiant notamment la compilation de `hub.rs` et les nouvelles dépendances `getrandom` / `tokio`), et garde `Cargo.lock` mis à jour/commité s'il a changé.
3. Dans `apps/desktop`, lance `bun install` et `bun run ts:check` (ainsi que `bun run ts:check` dans `apps/web`)`.
4. Teste `bun run hub:prepare`
5. Si `hub:prepare` passe, lance `bun run tauri:dev` et vérifie le démarrage du hub local (« Démarrer le serveur ici »), puis donne-moi le résultat exact de chaque étape.

