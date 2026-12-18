# Applications Tauri v2 (Vite + React 19 + Tailwind v4)

Aucun accès Prisma : elles parlent à un hub (LAN) ou au cloud.

| Dossier | Rôle |
|---|---|
| `apps/desktop` (`io.epe.school`) | Application de l'école : héberge le hub ou s'y connecte ; classes (RPC `@epe/rpc`). |
| `apps/teacher` (`io.epe.school.teacher`) | Application enseignant : cliente seulement ; appel hors ligne. |
| `packages/client` | Écrans choix du serveur et connexion, session, styles, découverte (partagés). |
| `packages/local-db` | Base locale et file d'attente de l'appel. |
| `crates/tauri-client` | Commandes Rust partagées : découverte des hubs, jeton. |

## Navigation (TanStack Router)

Les deux applications utilisent `@tanstack/react-router` (routes en code, historique **hash** : `#/classrooms`). Le routeur n'est monté qu'une fois la session ouverte : choix du serveur, démarrage du hub et connexion restent pilotés par `App` (ils dépendent de l'état de session, pas d'une URL). `App` donne au routeur son contexte (`api`, école, `onLogout`) via `RouterProvider context`.

- `apps/desktop/src/lib/views.ts` : source unique des écrans (chemin, libellé, groupe, icône), module pur testé (`views.test.ts`). Barre latérale, palette Ctrl+K et Alt+1…9 en dérivent.
- `apps/desktop/src/router.tsx` : arbre de routes. Ajouter un écran = une entrée dans `views.ts` + une route ici. Le parcours entre écrans utilise `Link` (pas de callback `onNavigate`).
- La classe ouverte dans `/classrooms` est le paramètre d'URL `?classroom=<id>` (retour arrière et rechargement la retrouvent).
- Chemin inconnu : retour à l'accueil. `apps/teacher/src/router.tsx` : une seule route (`/`, l'appel) ; les prochains écrans s'y ajoutent.

## Écrans de l'application école

`Shell` (navigation, `Outlet`) puis `ClassroomsScreen`, `TeachersScreen` (création avec mot de passe généré — affiché une fois — ou défini par l'école ; retrait), `TimetableScreen` (créneaux par classe, conflits signalés par le serveur), `AccessScreen` (comptes : première/dernière connexion, mot de passe à changer, blocage ; connexions récentes avec détails — heure exacte, appareil, IP, agent utilisateur — déconnexion d'une session, blocage d'appareil ; rafraîchi toutes les 20 s). Données via `useApiData`.

## Session

Hub et école en `localStorage` ; jeton dans le coffre du système (`crates/tauri-client`, `keyring` 4), une entrée par application. Règles pures : `packages/client/src/sessionRules.ts`. Android demandera un autre stockage.

## Appel hors ligne (`apps/teacher`)

- L'écran lit et écrit uniquement dans la base SQLite de l'appareil (`src-tauri/src/local_database.rs` → `crates/local-sqlite`), une base par utilisateur et école sous `<app_data>/local/`, **non chiffrée**.
- Envoi à chaque saisie puis toutes les 15 s.
- Les séances viennent désormais des écrans Enseignants et Emploi du temps de l'application école. Données de test (optionnel) : fermer l'application école, puis `seed:demo` avec `DB_DRIVER=pglite` et `PGLITE_DATA_DIR=<app_data>/hub/data` de `io.epe.school` (séances du lundi au vendredi).

## Lancer

- `bun run tauri:dev` dans `apps/desktop` (port 1420) ou `apps/teacher` (port 1421) ; les deux peuvent tourner en même temps.
- Un hub lancé en dev accepte ces deux origines. Autre hub (`next dev`, application installée) utilisé par une application en dev : ajouter `http://localhost:1421` à `RPC_ALLOWED_ORIGINS`.
- Quitter le hub de l'appareil pour un autre serveur l'arrête ; la déconnexion le laisse tourner.
