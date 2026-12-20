# Commandes opérateur

## Rouvrir la fenêtre desktop sans relancer `bun run dev:desktop`

> Prérequis : le serveur Vite doit déjà tourner sur le port `1420` (le build `debug` de Tauri charge `http://localhost:1420`).

### Lancement direct du binaire compilé (instantané)

```powershell
D:\cargo-target\epe-school\debug\epe-desktop.exe
```

En arrière-plan (sans bloquer le terminal) :

```powershell
Start-Process D:\cargo-target\epe-school\debug\epe-desktop.exe
```

### Après une modification Rust (sans relancer Vite)

```powershell
cargo run --manifest-path apps/desktop/src-tauri/Cargo.toml
```

### Recharger l'interface sans fermer la fenêtre

`Ctrl+R` ou `F5` directement dans la fenêtre Tauri.
