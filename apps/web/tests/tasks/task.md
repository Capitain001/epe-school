Applique le patch `lan-discovery-step6.patch` 

1. Vérifie `git status` et `git log -n 6 --oneline`, puis applique le patch avec `git am` (avec `--3way` si un conflit survient).
2. Lance les tests de `crates/lan-discovery` (`cargo test -p lan-discovery`).
3. Compile l'ensemble du workspace Cargo (`cargo check --workspace` ou `cargo build --workspace`) pour vérifier la résolution des dépendances et la mise à jour éventuelle de `Cargo.lock` (sans casser les versions nécessaires).
4. Donne-moi le résultat exact des tests `lan-discovery`, de la compilation du workspace et de l'état de `Cargo.lock` / `git status`.