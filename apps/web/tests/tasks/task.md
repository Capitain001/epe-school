
`apps/teacher` fonctionne : appel hors ligne puis resynchronisation vérifiés avec la vraie application. Je fais un dernier contrôle du patch.

`apps/teacher` est créée et contient l'écran d'appel. `apps/desktop` reste l'application de l'école, sans l'appel. Tout est dans `teacher-app-step11.patch`, à appliquer sur votre dépôt à jour (vos correctifs CORS et Windows sont conservés).

- **`apps/teacher` :** choix du serveur (découverte ou adresse), connexion, puis appel. Elle se connecte à un hub mais ne peut pas en héberger un.
- **Code commun :** les écrans de serveur et de connexion et la session sont dans `packages/client`. La découverte et le stockage du jeton en Rust sont dans `crates/tauri-client`.
- **Passation :** `docs/passasion.md` et `docs/techs/desktop.md` sont à jour dans le patch.

Vérifié sous Linux avec les deux applications et un hub local : appel en ligne, puis hub coupé, fermeture et réouverture, et les trois pointages partent au retour du hub. L'application de l'école se connecte toujours au même hub. **Non vérifié :** Windows, et la découverte d'un hub réel depuis `apps/teacher`.

Pour essayer, à la racine du dépôt :
```powershell
git apply teacher-app-step11.patch
bun install
```
Puis lancez `bun run tauri:dev` dans `apps/desktop`, démarrez le serveur, et lancez la même commande dans `apps/teacher` depuis un second terminal.

- L'application de l'école vous demandera de vous reconnecter une fois, car chaque application range désormais son jeton à part.
- Si `apps/teacher` tourne sur une autre machine, son pare-feu doit aussi autoriser l'UDP 47811 en entrée.

Il manque toujours les écrans pour créer les enseignants et l'emploi du temps, sans lesquels l'appel ne marche qu'avec les données de démonstration. C'est la suite côté application de l'école.