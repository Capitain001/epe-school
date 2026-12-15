Applique `offline-attendance-step10.patch`:

git apply offline-attendance-step10.patch
bun install

et prépare l'environnement de test sur Windows (PowerShell) :

1. Vérifie `git status` et `git log -n 6 --oneline`, applique `token-stop-hub-step9.patch` si nécessaire puis `offline-attendance-step10.patch` (avec `--3way` si un conflit survient), et exécute `bun install` à la racine.
2. Lance `cargo check --workspace` et `bun run ts:check` dans `apps/desktop` et `apps/web` pour vérifier qu'il n'y a aucune régression ou erreur de compilation.
3. Donne-moi le résultat exact de l'application du patch, de `cargo check --workspace`, des contrôles TypeScript et de l'état de `git status`.