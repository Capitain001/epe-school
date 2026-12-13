Applique le patch hub-pglite-step5.patch :

1. Vérifie `git status` et `git log -n 6 --oneline`, puis applique le patch avec `git am` (avec `--3way` si un conflit survient).
2. À la racine, lance `bun install` 
3. Dans `apps/web`, exécute `bun run ts:check` et vérifie la procédure de démarrage/migration PGlite décrite dans `docs/tasks/hub-pglite.md`.
4. Lance un test de build Next (`bun run build`, avec `BETTER_AUTH_SECRET` si nécessaire) et `bun run ts:check` dans `apps/desktop` pour confirmer qu'il n'y a aucune régression.
