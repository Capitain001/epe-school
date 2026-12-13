Applique les deux nouveaux patches  (`types-fix-step3b` puis `pglite-spike-step4`) et exécute les validations locales demandées sur Windows :

1. Vérifie `git status` et `git log -n 4`. Si tes corrections manuelles précédentes de l'étape 1 sur `dashboard`, `students` ou `layout.tsx` créent un conflit avec `types-fix-step3b` (qui introduit `hasData(r)` dans `@epe/types`), privilégie la version du patch pour rester aligné avec le dépôt distant.
2. Applique les patches dans l'ordre avec `git am` :
   - `git am types-fix-step3b.patch` (ou `types-fix-step3b`)
   - `git am pglite-spike-step4.patch` (ou `pglite-spike-step4`)
3. À la racine, lance `bun install` puis exécute le script/prototype PGlite documenté dans `docs/tasks/hub-pglite.md` pour vérifier qu'il tourne bien sur Windows.
4. Dans `apps/web`, exécute :
   - `bunx prisma generate`
   - `bun run ts:check`
   - `bun run build` (`next build`) pour valider le build Next.js complet demandé par l'IA distante.
5. Dans `apps/desktop`, exécute `bun run ts:check` et vérifie `cargo check` dans `src-tauri` si ce n'est pas encore fait.
6. Donne-moi le résultat exact de l'application des patches, du prototype PGlite, de `ts:check` (`web` + `desktop`) et de `next build` afin que je puisse débloquer l'étape suivante (`DB_DRIVER=pglite` + migrations au démarrage du hub).