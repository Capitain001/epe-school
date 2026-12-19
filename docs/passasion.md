# Passation — EPE school : migration Capacitor → Tauri + LAN hors ligne

Point de sauvegarde : à coller en début de nouvelle session, **à mettre à jour avant chaque tâche** (état du code, décisions, pièges, prochaines étapes). Le propriétaire a confié la suite : les choix techniques et le schéma Prisma sont à ta main (projet en full dev, aucune donnée à migrer).

## 1. Projet
- Gestion scolaire (primaire → lycée). Dépôt : github.com/Capitain001/epe-school (main). Référence d'architecture Tauri : github.com/Capitain001/attendancy (main).
- Stack : Next.js 16.5.1, Prisma 7.10.1 + Postgres / PGlite, Better Auth (plugin `bearer` activé), Valibot, Tailwind v4 + shadcn/base-ui, bun, Rust (workspace Cargo).
- Priorités fonctionnelles : `docs/features.md`. Progression : `docs/progression.md` (lot 2 « Personnes » en cours) et `docs/tasks/roadmap.md`.
- Plan de migration détaillé : `docs/tasks/tauri-lan.md`. RPC : `docs/techs/rpc.md`. Hub PGlite : `docs/tasks/hub-pglite.md`.

## 2. Préférences du propriétaire (à respecter)
- UI sobre, épurée, professionnelle : formulaires à plat sur la page (pas d'effet card), `rounded-xs` au maximum, peu de texte.
- Avant de toucher `apps/web/src/services/**` : lire `skills/service-module-pattern/SKILL.md` et le `CLAUDE.md` du service (1 modèle Prisma = 1 service, tenant = `schoolId` issu de la session, jamais du client).
- Échanges en français ; mémoire/notes en français.
- Environnement local du propriétaire : Windows (PowerShell).
- Ce document de passation sert de point de sauvegarde : le mettre à jour avant chaque tâche.

## 3. Objectif en cours
1. Passer de Capacitor + SQLite à Tauri v2.
2. Structure LAN locale : l'app fonctionne hors Internet entre appareils du même réseau, CRUD compris.
3. Séparer le backend Next.js des apps clientes.
4. Les clients (apk/exe enseignant) doivent travailler sans LAN ni Internet, puis synchroniser en se connectant au LAN **ou** à Internet.

## 4. Décisions prises
- **ElectricSQL écarté** : lecture seule (pas de write-path), exige un vrai Postgres source, Electric Cloud arrêté en sept. 2026 (équipe chez Databricks).
- **Trois niveaux, un seul protocole de synchro** : client (SQLite Tauri, sous-ensemble + outbox) ; hub école (même backend que le cloud, base légère) ; cloud optionnel (Next + Postgres). Le client pousse vers le premier hub joignable (LAN sinon cloud) puis tire depuis son curseur.
- **Base du hub : PGlite retenu** (`@electric-sql/pglite` 0.6.3 + `pglite-prisma-adapter` 0.7.2, détail dans `docs/tasks/hub-pglite.md`). Validé sur le schéma complet (55 tables, triggers, `btree_gist`, `daterange`, contraintes d'exclusion), persistance disque après `kill -9`, inscription d'école, connexion, RPC et concurrence (10 inscriptions simultanées pour 3 places → 3 acceptées ; 100 créations simultanées en 1,6 s ; 200 lectures simultanées en 1,2 s médiane / 2,2 s max). Repli prévu uniquement si la charge réelle sur appareils échoue : SQLite côté hub avec schéma dédié et synchro manuelle.
- **Protocole de synchro prévu** : ids UUID v7 côté client, opérations idempotentes (`operationId`), journal serveur à `seq` monotone, pull `since=seq`, suppressions logiques. Conflits : dernier écrivain par champ pour les fiches ; règles métier avec rejet motivé (appel, effectifs, notes verrouillées) ; paiements en ajout seul.
- **Actions hors ligne côté enseignant** : appel, saisie de notes, consultation des effectifs. Inscriptions, paiements et emplois du temps restent réservés au hub (cohérence immédiate : effectif max, caisse).
- **Application enseignant séparée** (`apps/teacher`, décision du propriétaire) : les écrans enseignant n'y sont que là ; `apps/desktop` reste l'application de l'école.
- **Ordre des cibles** : l'application enseignant sur Android viendra **après** la version desktop.
- **Source de vérité en coupure Internet** : **le hub local fait foi** pendant la coupure (avec réconciliation vers le cloud au retour du réseau).
- **Empaquetage du hub** : sidecar = build Next.js `standalone` + binaire runtime embarqué (Tauri sidecar/resource), lancé et supervisé par `crates/lan-host` avec `DB_DRIVER=pglite`.
- **Découverte du hub** : balise UDP (reprise d'`attendancy`). La balise ne donne accès à rien : le jeton Better Auth reste obligatoire. Adresse du hub = adresse source du datagramme.

## 5. État du code
Les étapes 1 à 16 et le lot A sont appliqués sur `main` (commit `e48e14f`). La modélisation **Phase 3** (`implementation/schema/`, `implementation/post-migrate/`, `docs/PLAN.md`) est validée sur PostgreSQL 16 et sur le DDL réel dans PGlite 0.6.3, prête pour l'étape A.

Structure actuelle :

```
apps/web/              Next.js 16.5.1 (backend + web)
apps/desktop/          @epe/desktop : application de l'école (hub embarqué, classes)
apps/teacher/          @epe/teacher : application enseignant (appel hors ligne)
packages/ui/           @epe/ui : composants, thème et styles partagés (présentation seule)
packages/client/       @epe/client : écrans serveur/connexion, session, découverte (utilise @epe/ui)
packages/local-db/     @epe/local-db : base locale et outbox d'appel
packages/rpc/, types/  client et contrat RPC
crates/tauri-client/   commandes Rust partagées (découverte, jeton)
crates/local-sqlite/   bases SQLite des clients
crates/lan-discovery/, lan-host/   balise UDP, supervision du hub
```

Workspace Cargo racine : `members = ["apps/*/src-tauri", "crates/*"]`. Détail : `docs/techs/desktop.md`.

Fait et vérifié :
- **Étape 1 (`monorepo-step1`)** : monorepo bun + turbo, Next 16.5.1. `bun install` OK, tests de règles métier verts.
- **Étape 2 (`rpc-step2`)** : `POST /api/rpc/<action>` (`apps/web/src/lib/rpc/{actions,handle,contract}.ts`, route `app/api/rpc/[action]/route.ts`), allowlist de 45 actions, 401/404/400/500, CORS (origines Tauri + `RPC_ALLOWED_ORIGINS`). Tests : `bun run test:rpc` (`apps/web`, 6 ok), `bun run test` (`packages/rpc`, 4 ok).
- **Étape 3 (`desktop-step3`)** : `apps/desktop` (hub → login Better Auth → école → liste des classes via RPC), `src-tauri` (plugins http/opener), `trustedOrigins` Better Auth. `vite build` et `cargo check` validés.
- **Étape 3b & 4 (`types-fix-step3b`, `pglite-spike-step4`)** : garde `hasData(r)` dans `@epe/types`, génération Prisma 7.10.1, `ts:check` vert sur `apps/web` et `apps/desktop`, `cargo check` vert, `next build` complet validé en local (25 pages générées, dashboard dynamique enveloppé dans `<Suspense>`).
- **Étape 5 (`hub-pglite-step5`)** : `DB_DRIVER=pglite` (`PGLITE_DATA_DIR`) dans `apps/web/src/lib/prisma.ts`, migration initiale (55 tables + `prisma/post-migrate/*.sql`) et mise à niveau idempotente au démarrage du serveur, correction de la route d'inscription d'école pour fonctionner sans `DATABASE_URL` sur un hub. Vérifié en serveur réel (`next build` + `next start`).
- **Étape 6 (`lan-discovery-step6`)** : `crates/lan-discovery` (lib `lan_discovery`, modules `addr` et `beacon`). Balise UDP : application `epe-school-hub`, version 1, port fixe `47811`, annonce toutes les 2 s, expiration 6 s, contenu = identifiant du hub, nom, port HTTP. Datagrammes reçus non fiables (taille ≤ 512 octets, format, adresse source locale vérifiés), table bornée à 64 hubs. Annonce sur les réseaux réels (points d'accès, réseaux locaux, à défaut link-local, à défaut virtuelles ; cellulaire et pair-à-pair écartés). `local_ifaces()` liste les interfaces via `if-addrs`. Validé en local par le propriétaire : `cargo test -p lan-discovery` (33 tests ok), `cargo check --workspace` ok ; `Cargo.lock` mis à jour (`lan-discovery`, `if-addrs`, `windows-sys 0.59.0`). 

- **Étape 7 (`lan-host-step7`, validée par le propriétaire)** : `crates/lan-host`. `HostConfig::next_standalone(runtime, dossier_standalone, data_dir, hub_id, nom, port)` ; env imposé au sidecar : `NODE_ENV=production`, `PORT`, `HOSTNAME=0.0.0.0`, `DB_DRIVER=pglite`, `PGLITE_DATA_DIR` (+ `extra_env`). `HubHost::start(cfg)` : états `Starting` → `Ready{port}` (port TCP local joignable) → `Crashed{code, restart_in}` ; redémarrage avec délai doublé de 1 s à 30 s (remis à 1 s après 60 s de marche stable) ; balise annoncée uniquement pendant `Ready` ; `stop()`/drop tue le sidecar ; journal optionnel (`log_path`) ; `pick_port(préféré)` ; port préféré `DEFAULT_PORT = 3210`. 9 tests verts en sandbox (crate isolé, tokio épinglé) avec un faux sidecar (le binaire de test relancé). Non compilé sous Windows (`creation_flags(CREATE_NO_WINDOW)`) ni testé avec un vrai Next standalone. 
- **Étape 8 (`hub-sidecar-step8`, patch livré, non validé en local)** :
  - `apps/web/next.config.ts` : `output: "standalone"`, `outputFileTracingRoot` = racine du monorepo (donc `server.js` sous `.next/standalone/apps/web/`, `node_modules` à la racine du standalone), fichiers PGlite (`.wasm`, `.data`, extensions) ajoutés au traçage. Vérifié en sandbox (Node 22) : le bundle (95 Mo) démarre avec `DB_DRIVER=pglite`, migre la base, inscription d'école 201, connexion Better Auth avec `set-auth-token`.
  - Correctif trouvé par ce test : un hub neuf n'avait aucun plan, l'inscription échouait (« Plan STARTER absent »). `src/lib/database/defaultPlans.ts` (`ensureDefaultPlans`) est appelé au démarrage du hub (`prepareSharedHubDatabase`) et par `prisma/seed.ts`.
  - `apps/desktop/scripts/prepare-hub.mjs` (`bun run hub:prepare`, lancé par `beforeBuildCommand`) : build web, copie du standalone + `.next/static` + `public/` dans `src-tauri/resources/hub/` (contenu ignoré par git, `.env*` retirés), runtime Node `v24.11.0` téléchargé depuis nodejs.org avec SHA-256 vérifié (cache `apps/desktop/.cache`), ou `HUB_RUNTIME=<chemin>` ; `HUB_SKIP_WEB_BUILD=1` réutilise le build. `tauri.conf.json` : `bundle.resources = {"resources/hub": "hub"}`.
  - `crates/lan-host` : `identity::load_or_create(dir)` (id du hub 32 hex + secret Better Auth 64 hex, fichiers `hub-id` / `hub-secret`, persistants), `strip_verbatim` (préfixe `\\?\` Windows), `DEFAULT_PORT` exporté. 12 tests verts en sandbox.
  - `apps/desktop/src-tauri/src/hub.rs` + `lib.rs` : commandes `discover_start` (idempotent, émet `hubs-changed`), `discover_stop`, `discovered_hubs`, `start_hub(name?)` (attend `Ready`, rend `{url, port, hub_id}`, émet `hub-state`), `stop_hub`, `hub_status` ; arrêt du sidecar à `RunEvent::Exit`. Dossier du hub : `EPE_HUB_DIR`, sinon (debug) `src-tauri/resources/hub` s'il est préparé, sinon ressources de l'app. Données dans `<app_data>/hub/` (`data/` PGlite, `hub-id`, `hub-secret`, `hub.log`). Env passé au sidecar : `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL=http://127.0.0.1:<port>`, `NEXT_TELEMETRY_DISABLED`. **Non compilé** (Tauri exige un cargo plus récent que celui du sandbox) : à valider par `cargo check --workspace`.
  - Interface : `src/lib/native.ts` (`useDiscoveredHubs`, `startHub`), `HubScreen` (hubs du réseau, « Démarrer le serveur ici », saisie manuelle repliée), `App` (session `local` : le hub de l'appareil est relancé à l'ouverture, port mis à jour). `tsc --noEmit` vert sur `apps/desktop` et `apps/web`.
- **Étape 9 (`token-stop-hub-step9`, patch livré)** :
  - Jeton Bearer dans le coffre du système : `src-tauri/src/session_token.rs` (crate `keyring` 4 ; commandes `save_session_token`, `load_session_token`, `delete_session_token`). `localStorage` ne garde que `{hubUrl, schoolId, local}` ; un ancien jeton en clair est effacé à l'ouverture (une reconnexion est demandée).
  - Arrêt du hub quand on quitte le serveur de cet appareil pour un autre (`shouldStopLocalHub`) ; la déconnexion le laisse tourner.
  - Règles pures dans `src/lib/sessionRules.ts`, 8 tests (`bun run test` dans `apps/desktop`).
  - Vérifié en sandbox (Linux, cargo 1.97) : `cargo check --workspace`, `ts:check`, `vite build`, parcours interface avec commandes Tauri simulées. **Non vérifié** : écriture réelle dans le Gestionnaire d'identification Windows.
- **Étape 10 (`offline-attendance-step10`, patch livré)** :
  - `crates/local-sqlite` (rusqlite, SQLite embarqué) + commandes `query_local_database`, `run_local_transaction` ; bases sous `<app_data>/local/`.
  - `packages/local-db` : `upgradeLocalSchema` (`PRAGMA user_version`), `synchronizeAttendance` (envoi par lots puis rechargement), requêtes de la feuille d'appel. Capacitor supprimé.
  - `apps/desktop` : écran « Appel » (séances du jour, Présent/Absent/Retard/Excusé), synchro à chaque saisie puis toutes les 15 s ; `userId` gardé dans la session (ouvre la base hors ligne ; une reconnexion est demandée une fois).
  - `seed:demo` fonctionne aussi sur un hub (`DB_DRIVER=pglite`).
  - Vérifié sous Linux avec la vraie application Tauri et un hub PGlite (`next dev`) : appel en ligne, hub coupé (3 saisies en attente), application fermée puis rouverte hors ligne, hub relancé, 3 pointages présents sur le hub. Jeton relu depuis le coffre Linux (Secret Service). **Non vérifié** : Windows, hub distant sur une autre machine.
- **Étape 11 (`teacher-app-step11`, patch livré)** : `apps/teacher` créée ; appel retiré de `apps/desktop` ; code commun dans `packages/client` et `crates/tauri-client`. Le jeton est rangé par application (une reconnexion demandée dans l'application école). Vérifié sous Linux avec les deux applications Tauri et un hub `next dev` : appel en ligne, hors ligne, réouverture, resynchronisation, déconnexion, puis connexion de l'application école. **Non vérifié** : Windows, découverte réelle depuis `apps/teacher`.

- **Étape 12 (`school-people-timetable-step12`, patch livré)** : écrans de création des enseignants et de l'emploi du temps dans `apps/desktop`.
  - Services complets `teacher` (lecture, `createTeacherAction`, `removeTeacherAction`) et `timetable-slot` (lecture école/classe, création, modification, retrait) ; 7 actions ajoutées à l'allowlist RPC (52 au total). Orchestration dans `modules/teacher/manageTeacher.ts` (compte + `UserSchool` TEACHER + fiche `Teacher` en une transaction ; compensation par `deleteJustCreatedUser`).
  - Création directe : mot de passe provisoire de 12 caractères généré côté serveur, rendu une seule fois, jamais journalisé. Courriel déjà connu : refusé (passer par une invitation). Retrait : soft delete + `UserSchool` `INACTIVE`, refusé tant que des créneaux existent.
  - Emploi du temps : aucune contrainte SQL n'interdit les chevauchements ; contrôle classe / enseignant / salle dans la transaction d'écriture (`timetable-slot/policy.ts`), sous verrou consultatif par école. Retrait et modification : droit `TIMETABLE`/`UPDATE`.
  - Interface : `Shell` (Classes, Enseignants, Emploi du temps), `TeachersScreen`, `TimetableScreen`, hook `useApiData` ; `Page` accepte `wide`.
  - Vérifié : `tsc` vert (web, desktop, teacher), `vite build`, `test:rpc`, `test:timetable-rules` (6), et un scénario de bout en bout sur hub PGlite (`next dev`) : 32 contrôles (création, doublons, conflits, droits, isolation entre écoles, retrait, accès coupé) et 5 créations simultanées identiques → 1 seule acceptée. La feuille d'appel (`/api/sync/roster`) d'un enseignant créé par ces écrans contient ses créneaux, sans `seed:demo`. **Non vérifié** : écrans ouverts dans une fenêtre Tauri, verrou sur un vrai Postgres, Windows.

- **Étape 13 (`access-tracking-step13`, patch livré)** : mots de passe des comptes créés par l'école et suivi des connexions.
  - Création d'enseignant : mode `GENERATED` (aléatoire) ou `FIXED` (défini par l'école). Dans les deux cas `User.mustChangePassword` (migration `20261215000000_must_change_password`), levé uniquement par `POST /api/session/change-password` (mot de passe actuel, nouveau différent, autres sessions fermées). Tant que le drapeau est levé : 403 sur `authAccess`, la synchro et le choix de l'école. Écran `ChangePasswordScreen` (packages/client, donc application école ET enseignant) et page web `/change-password`.
  - Suivi côté serveur : hooks Better Auth `session.create.before/after` → refus des comptes/appareils bloqués, écriture de `UserDevice` + `UserSession` (échec d'écriture = session retirée). Services `user-session`, `user-device` ; modules `login-tracking`, `member-access`. Le client annonce l'appareil (`x-device-id/os/type/app`, `packages/client/src/device.ts`).
  - Application école : écran **Accès** (comptes avec première/dernière connexion et mot de passe à changer ; connexions récentes avec détails ; déconnecter une session, bloquer un appareil, bloquer un compte). 7 actions RPC de plus (59 au total). Présentation extraite en fonctions pures testées (`apps/desktop/src/lib/accessView.ts`).
  - Vérifié : `tsc` vert (web, desktop, teacher, client), tests unitaires (`test:login-tracking` 6, desktop 5, client 10, `test:rpc` 7, `test:timetable-rules` 6), scénario de bout en bout sur hub PGlite (`next dev`) : 51 contrôles (modes de mot de passe, changement forcé sur RPC/synchro/choix d'école, première connexion / nouvel appareil, révocation, blocage d'appareil et de compte, isolation entre écoles), rejoué aussi sur un hub dont la base préexistait sans la migration. Pages web `/login` et `/change-password` répondent 200. **Non vérifié** : écrans dans une fenêtre Tauri, formulaire `/change-password` dans un navigateur, Postgres réel, Windows, `vite build` et `next build` (polices Google bloquées dans le bac à sable).

- **Étape 15 (`ui-package-step15`, patch livré, à valider)** : package `@epe/ui` (`packages/ui`) pour partager l'interface entre les applications Tauri. Détail : `docs/techs/ui.md`.
  - Déplacés avec `git mv` (historique conservé) : `client/src/ui.tsx` → `ui/src/primitives.tsx`, `client/src/{theme,themeRules,themeRules.test}.ts` et `styles.css` → `ui/src/`, `desktop/src/components/{ReusableDialog,states,CommandPalette}.tsx` → `ui/src/`. Aucun changement de comportement.
  - Imports : `@epe/ui` (composants), `@epe/ui/theme` (`initTheme`, `setThemeMode`, `useThemeMode`), `@epe/ui/styles.css`. `@epe/client/ui` et `@epe/client/theme` n'existent plus. `@epe/client/styles.css` reste le point d'entrée CSS des applications : il importe `@epe/ui/styles.css` et ajoute les sources Tailwind des écrans partagés de `@epe/client`.
  - `tailwindcss` passe de `@epe/client` à `@epe/ui` ; `bun.lock` mis à jour à la main sur ces seuls points (`bun install --frozen-lockfile` passe).
  - Vérifié : `tsc` vert sur `packages/ui` et `packages/client` ; erreurs de `apps/desktop` identiques à celles d'avant (client Prisma non généré dans le bac à sable) ; `vite build` vert pour `apps/desktop` et `apps/teacher` (variables de thème et classes de `@epe/ui` présentes dans le CSS) ; `bun test` vert (ui 4, client 16). **Non vérifié** : rendu dans une fenêtre Tauri, Windows, `apps/web` (garde ses propres composants shadcn : `components/app/ui.tsx`, `ReusableDialog.tsx`).

- **Lot A « usage réel de l'école » (`school-structure-lotA`, patch livré, à valider)** : parcours de mise en place dans `apps/desktop`. Reconstruit après perte du travail non commité de la session précédente.
  - Écrans : **Accueil** (checklist 8 étapes + « Continuer »), **Année** (création, année en cours, trimestres/semestres en un clic), **Classes** (niveaux par modèles Primaire/Collège/Lycée, création de classes en lot, détail : professeur principal, matières, enseignant, coefficient, heures, copie depuis une autre classe), **Matières et salles** (matières usuelles en un clic, liste libre, salles).
  - Logique pure testée (`bun test src`, 12 ok) : `lib/schoolSetup.ts`, `academicCalendar.ts`, `schoolStructure.ts` ; hook `useActionRunner`/`expectData` dans `lib/useApiData.ts`.
  - Serveur : la première année d'une école devient l'année en cours ; un refus de suppression RESTRICT (PGlite, P2039) donne un message clair (`utils/server/restrictViolation.ts`, `bun run test:restrict-violation` dans `apps/web`).
  - Vérifié : `tsc` vert (web, desktop, teacher, client), `vite build`, scénario de bout en bout sur hub PGlite (25 contrôles). **Non vérifié** : interface ouverte dans un navigateur ou Tauri (aucun navigateur dans le bac à sable).
  - Pièges : une action RPC sans argument doit recevoir un corps vide (pas `{}`) ; les dates serveur sont typées `Date` mais arrivent en texte ISO (`asIsoDate`) ; ne pas utiliser `pkill -f "next dev"` dans une commande qui contient cette chaîne.
  - Reste à faire : **lot B** (écran Élèves, import Excel/CSV avec modèle, aperçu et erreurs, affectation par classe) puis **lot C** (créneaux fixes, grille classe/enseignant/salle, états vides explicites de l'emploi du temps).

- **Étape 16 (`tanstack-router-step16`, patch livré, à valider)** : routage des clients avec `@tanstack/react-router` ^1.171 (`apps/desktop` et `apps/teacher`). Détail : `docs/techs/desktop.md`, section Navigation.
  - Routes en code, historique hash. Routeur monté après l'ouverture de session ; hub, connexion et changement de mot de passe restent dans `App`. Contexte (`api`, école, `onLogout`) passé par `RouterProvider`.
  - Desktop : `lib/views.ts` (écrans, chemins, pur et testé), `router.tsx`, `Shell` (`Link`, `Outlet`, palette et Alt+1…9 via `navigate`). Plus de `onNavigate` dans les écrans (`Link`). Classe ouverte = `?classroom=<id>`. Chemin inconnu → accueil. Teacher : route `/` (appel).
  - Vérifié : `tsc` vert (desktop, teacher), `bun test` (desktop 30, teacher 2), `vite build` des deux apps, test de fumée réel dans un DOM simulé (clic sur lien, Alt+3, paramètre d'URL, chemin inconnu). **Non vérifié** : fenêtre Tauri, Windows.
  - Piège : une route qui lit son propre `useSearch()` dans son composant doit annoter le type (référence circulaire).

- **Étape 14 (`auth-person-split-step14`, patch livré, à valider — 16 déc. 2026)** : réparation de la dette « auth mélangée au profil » dans `User`.
  - Constat : `User` portait à la fois l'identité (firstName?, lastName?, avatarUrl, sex…) et le compte de connexion (email, phoneNumber, name, image, status, mustChangePassword, sessions, accounts) ; `Session`/`Account`/`Verification` vivaient dans `public`.
  - Décision : deux schémas Postgres. `auth` = propriété exclusive de Better Auth (`AuthUser`, `Session`, `Account`, `Verification`). `public.User` = la PERSONNE (identité métier), créée en premier, id généré par la DB. `AuthUser` est une extension 1-1 optionnelle : sa clé primaire EST la clé étrangère vers `User.id` (AuthUser.id = User.id garanti par la DB, aucun compte orphelin possible, donc pas de trigger anti-orphelin). Supprimer un compte ne touche jamais la personne ni son historique.
  - `AuthUser.name` = seule projection du profil (sens unique profil → auth, écrite par UN seul service). `image` jamais lue ni écrite. Avatar : `User.avatarUrl` uniquement.
  - `Student` : le dossier élève référence toujours un `User` (identité sur la personne, plus de doublon firstName/lastName/sex/dateOfBirth/birthPlace) ; le compte reste optionnel. `SuperAdmin.userId` remplace `email`. `Invitation.userId` : rattacher un compte à une personne existante.
  - Better Auth : `user.modelName = "authUser"`, `advanced.database.generateId = false` (la DB génère les ids de Session/Account/Verification ; ceux d'AuthUser viennent de `User.id`).
  - Migration à la main (`20261216000000_split_auth_person`) : le moteur de schéma Prisma est indisponible dans le bac à sable.
  - Élèves : `modules/student/manageStudent.ts` (personne + dossier dans une transaction ; identité et statut modifiés ensemble). Les DTO élève et inscription restent à plat (`firstName`, `lastName`…), la feuille d'appel est inchangée. Sexe facultatif.
  - L'email d'une personne se lit par `authUser` et peut être `null` (liste des enseignants, historique des connexions après révocation d'un compte). La liste des comptes ne montre que les personnes qui en ont un.
  - Vérifié : `tsc` (web, desktop, teacher, packages), tests unitaires, migration rejouée dans PGlite sur des données de l'ancien schéma (colonnes identiques au schéma Prisma, hors `Share.roles`, non touché par cette étape), scénario de bout en bout sur hub PGlite (`next dev`, 52 contrôles). **Non vérifié** : Postgres réel, `prisma migrate dev`, `next build`, écrans dans un navigateur ou Tauri.

- **Étape A Phase 3 (`phase3_schema`, bascule directe — 18 déc. 2026)** :
  - Schéma `implementation/schema/*.prisma` (81 modèles, 48 enums) fusionné dans `apps/web/prisma/schemas/` ; 6 scripts `implementation/post-migrate/*.sql` (y compris `55_finance.sql`, bascule directe sans données à migrer) copiés dans `apps/web/prisma/post-migrate/`.
  - Migration `20261218200000_phase3_schema` générée (`prisma migrate diff`), client Prisma 7.10.1 régénéré, `db-constraints.ts` régénéré (93 uniques, 183 FK), `generate:types --all` (27 services) et `generate:naming` verts.
  - Service `time-period` ajouté (`CACHE.TIME_PERIOD`, RPC `get/create/update/deleteTimePeriodAction`), `timetable-slot` migré sur `periodId` (avec refus applicatif des périodes `isBreak = true`), `/api/sync/roster` projette `period.startTime`/`endTime`, `seedDemoSchool.ts` crée `TimePeriod` M1, `apps/desktop/src/screens/TimetableScreen.tsx` adapté à `periodId`.
  - Vérifié sous Windows : `prisma validate` OK, `hub:db:prepare` sur PGlite vierge (5 migrations + 8 scripts `post-migrate` appliqués puis double passe « Base déjà à jour »), `turbo ts:check` 8/8 packages verts, tests unitaires (`timetable-rules`, `rpc`, `student-policy`, `enrollment-policy`, `restrict-violation`, `generators`) verts.
  - **Lot 2 – Personnes (services + modules + RPC + tests — 18 déc. 2026)** :
    - `teacher` enrichi (`hireDate`, `employmentType`, `EMPLOYMENT_TYPES`, `updateTeacherAction`).
    - `teacher-subject` (habilitations matière, vérifie `isTeacherActive` avant création).
    - `guardian` + `guardian-student` (+3 droits distincts : `isFinancialResponsible`, `canPickUp`, `hasLegalCustody` ; `modules/guardian/manageGuardian.ts` crée `User` + `Guardian` + `GuardianStudent` en une transaction, scoping strict via `student.schoolId`).
    - `applicant` + `modules/admission/admitApplicant.ts` : admission atomique en 1 transaction (`User` + `Student` avec matricule séquentiel + `Enrollment` avec contrôle d'effectif max + `StudentFee` selon les `FeeStructure` applicables + `Applicant.status = ADMITTED` + audit), règles pures `applicant/policy.ts`.
    - `student-exit` + `modules/admission/recordStudentExit.ts` : sortie en 1 transaction (`StudentExit` + clôture des `Enrollment` actives + mise à jour `Student.status` + audit), règles pures `student-exit/policy.ts`.
    - `import-batch` + `import-row` + `modules/import/{policy,runImport}.ts` : dry-run (`previewImportBatchAction`) puis application atomique (`applyImportBatchAction`) ou annulation (`cancelImportBatchAction`) pour `STUDENTS`, `TEACHERS`, `GUARDIANS`.
    - Couches `server.ts` minimales ajoutées pour `fee-structure` et `student-fee` (respect strict de 1 modèle = 1 service).
    - 21 actions RPC ajoutées dans `apps/web/src/lib/rpc/actions.ts` ; `CACHE` et `CACHE_GRAPH` mis à jour (`TIME_PERIOD`, `APPLICANT`, `STUDENT_EXIT`, `IMPORT_BATCH`).
    - Vérifié : `generate:types --all` (36 services), `generate:types-check` OK, `generate:naming` OK, `test:lot2-people` (6/6), `turbo ts:check` 8/8 packages verts.
    - **Lot 2 UI (`apps/desktop` — 18 déc. 2026)** :
      - `StudentsScreen` enrichi en 4 onglets plats (sans alourdir la barre latérale / `Alt+1…9` préservé) : **Dossiers** (`StudentDrawer` + `StudentGuardiansSection` avec les 3 droits distincts + formulaire de sortie/radiation), **Candidatures** (`ApplicantsTab` : création, mise en attente/refus, admission atomique affichant matricule et nombre de frais attribués), **Sorties** (`StudentExitsTab`), **Import CSV** (`ImportTab` : téléchargement modèle CSV, upload/collage, dry-run avec rapport d'erreurs par ligne/champ, confirmation ou annulation, historique des lots).
      - `TeachersScreen` enrichi (`hireDate`, `employmentType`) + `TeacherDrawer` (édition contrat/embauche + habilitations matières `TeacherSubject`).
      - Helpers purs `lib/peopleLot2.ts` (parseur CSV `,`/`;`, BOM UTF-8, en-têtes FR/EN, modèles CSV) + tests `lib/peopleLot2.test.ts`.
      - Vérifié : `bun test src` (33/33), `vite build` OK, `ts:check` OK.
  - **Lot 3 – Appel (services + modules + RPC + UI `apps/desktop` — 18 déc. 2026)** :
    - `absence-justification` + `modules/attendance/reviewJustification.ts` (approbation = passage atomique des `Attendance` `ABSENT`/`LATE` de la plage `[fromDate, toDate]` à `justified = true` via `markAttendancesJustifiedInTx` + audit), règles pures `absence-justification/policy.ts`.
    - `slot-exception` (`CANCELED`, `SUBSTITUTED` exigeant un remplaçant actif, `MOVED` exigeant salle ou période non pause `isBreak = false`), règles pures `slot-exception/policy.ts`.
    - `lesson-log` (cahier de textes par créneau × date, auteur `Teacher` actif).
    - 10 actions RPC ajoutées dans `lib/rpc/actions.ts` ; `CACHE` et `CACHE_GRAPH` mis à jour (`ABSENCE_JUSTIFICATION`, `SLOT_EXCEPTION`, `LESSON_LOG`).
    - UI `apps/desktop` : `TimetableScreen` enrichi en 5 onglets plats (**Emploi du temps**, **Grille horaire** `TimePeriodsTab` avec modèle standard M1–M4/Récréation/S1–S2 en 1 clic, **Remplacements** `SlotExceptionsTab`, **Justifications** `JustificationsTab`, **Cahier de textes** `LessonLogsTab`) + helpers purs `lib/timetableLot3.ts`.
    - Vérifié : `generate:types --all` (39 services), `generate:types-check`, `generate:naming`, `test:lot3-attendance` (3/3), `apps/web` `ts:check`, `apps/desktop` `bun test src` (35/35), `vite build` et `ts:check` verts.
  - **Lot 5 – Notes (backend + RPC + tests — 18 déc. 2026)** :
    - `grading-scale` (`GradingScale`, `policy.ts` : `validateGradingScale`, `resolveHonor` ; `findApplicableGradingScale` cycle sinon défaut).
    - `evaluation` (`Evaluation`, soft delete, `lockEvaluationAction` / `unlockEvaluationAction` sous `GRADE`/`APPROVE` + audit, blocage modif/suppression si `isLocked`).
    - `grade` (`Grade`, `status` + `score` nullable, vérification dans la MÊME transaction de `isLocked`, `0 <= score <= maxScore` et appartenance de `Enrollment` à la classe ; calcul pur à la volée `computeSubjectAverage` / `computeWeightedAverage`).
    - `subject-appreciation` (`SubjectAppreciation`, upsert par `(enrollmentId, subjectId, termId)`).
    - `class-council` (`ClassCouncil`, `closeClassCouncilAction` / `reopenClassCouncilAction` + audit) et `council-decision` (`CouncilDecision`, refusé si conseil clôturé).
    - `report-card` + `modules/evaluation/publishReportCard.ts` : publication conditionnée à `ClassCouncil.isClosed = true`, snapshot JSON versionné (`schemaVersion: 1`), révocation (`revokeReportCardAction` avec motif obligatoire + audit) sans toucher à `data`, ré-émission en version `v + 1`.
    - 24 actions RPC ajoutées dans `lib/rpc/actions.ts` ; `CACHE` et `CACHE_GRAPH` mis à jour (`GRADING_SCALE`, `SUBJECT_APPRECIATION`, `CLASS_COUNCIL`, `COUNCIL_DECISION`, `REPORT_CARD`).
    - Vérifié : `generate:types --all` (46 services), `generate:types-check`, `generate:naming`, `test:lot5-evaluation` (4/4), `apps/web` `ts:check` verts.
    - **Lot 5 UI (`apps/desktop` — 18 déc. 2026)** :
      - `ClassroomsScreen` enrichi en 5 onglets plats (barre latérale / `Alt+1…9` préservés) : **Classes** (existant), **Évaluations & notes** (`EvaluationsTab` + `GradesDrawer` avec statuts `GRADED`/`ABSENT`/`EXCUSED`/`NOT_GRADED` et verrouillage), **Conseils de classe** (`CouncilsTab` + `CouncilDecisionsDrawer` + clôture/réouverture), **Bulletins** (`ReportCardsTab` : publication après clôture, aperçu snapshot figé en `ReusableDialog`, révocation avec motif obligatoire), **Barèmes** (`GradingScalesTab` + modèle standard `/20` en 1 clic).
      - Helpers purs `lib/evaluationLot5.ts` + tests `lib/evaluationLot5.test.ts`.
      - Vérifié : `bun test src` (38/38), `vite build` (199 modules) et `ts:check` verts.
  - **Lot 6 – Finance (backend + RPC + tests — 18 déc. 2026)** :
    - `discount-policy` (`DiscountPolicy`, soft delete, `policy.ts` : `validateDiscountPolicy` PERCENT ∈ [0..100] / FIXED ≥ 0, `computeEffectiveDiscount`).
    - `fee-structure` (complet : CRUD + soft delete + `findApplicableFeeStructures`).
    - `student-fee` (complet : solde calculé à la volée `amountDue - discount - Σ imputations actives`, trop-perçu négatif accepté = crédit D3, `applyStudentFeeDiscountAction` par politique ou ad hoc + audit).
    - `fee-installment` (`setFeeInstallmentsAction` vérifiant Σ échéances = `amountDue - discount`, `getOverdueInstallmentsAction` pour les relances aux responsables financiers).
    - `payment` + `payment-allocation` + `modules/finance/recordPayment.ts` : encaissement atomique en 1 transaction (`Payment` + `PaymentAllocation[]` respectant `ctrg_payment_fully_allocated` au COMMIT, numéro de reçu `REC-AAAA-00001` avec réessai sur P2002), annulation logique D2 (`cancelPaymentAction` + motif obligatoire + audit), report de crédit D3 (`transferPaymentAllocationAction` + audit sans toucher au `Payment`).
    - `payment-transaction` + `modules/finance/reconcileTransaction.ts` : enregistrement idempotent sur `(schoolId, provider, providerRef)` et rapprochement manuel atomique (`Payment` + `PaymentAllocation` + `MATCHED` + audit).
    - 21 actions RPC ajoutées dans `lib/rpc/actions.ts` ; `CACHE` et `CACHE_GRAPH` mis à jour (`DISCOUNT_POLICY`, `FEE_INSTALLMENT`, `PAYMENT_ALLOCATION`, `PAYMENT_TRANSACTION`).
    - Vérifié : `generate:types --all` (51 services), `generate:types-check`, `generate:naming`, `test:lot6-finance` (3/3), `apps/web` `ts:check` verts.
    - **Lot 6 UI (`apps/desktop` — 18 déc. 2026)** :
      - Onglet **Scolarité & Finance** dans `StudentsScreen` (`FinanceTab`, 5 sous-onglets plats sans alourdir la barre latérale) : **Frais & soldes** (`StudentFeesPanel` + `StudentFeeDrawer` avec remises et générateur d'échéancier), **Encaissements** (`PaymentsPanel` : encaissement + reçu `REC-AAAA-00001`, annulation logique D2 en `ReusableDialog`), **Mobile Money** (`MobileMoneyPanel` : enregistrement idempotent + rapprochement manuel), **Relances** (`OverduePanel` : échéances échues + responsables financiers), **Tarifs & remises** (`FeeStructuresPanel`).
      - Helpers purs `lib/financeLot6.ts` (`describeBalance`, `splitIntoInstallments`, `formatAmount`) + tests `lib/financeLot6.test.ts`.
      - Vérifié : `bun test src` (40/40), `vite build` (206 modules) et `ts:check` verts.
  - **Lot 7 – Production (18 déc. 2026)** :
    - `number-range` (`NumberRange` : attribution de plages disjointes sous verrou consultatif + exclusion GiST `60_sync.sql`, `consumeNextFromRange` avec repli automatique en cas d'épuisement, 3 actions RPC `get/issue/consumeNumberRangeAction`).
    - `sync-receipt` (`SyncReceipt` : journal d'idempotence par `(schoolId, deviceId, clientMutationId)`, intégré dans `POST /api/sync/attendance` pour court-circuiter les rejeux sans ré-application).
    - Purges R4 (`modules/maintenance/{retentionPolicy,purgeRawData}.ts` + CLI `bun run maintenance:purge`) : `ImportRow` (30 j après application/annulation), `SyncReceipt` (90 j), vidage `PaymentTransaction.rawPayload` (90 j après rapprochement, ligne conservée).
    - Vérifié : `generate:types --all` (53 services), `generate:types-check`, `generate:naming`, `test:lot7-production` (3/3), `test:attendance-rules` (2/2) et `apps/web` `ts:check` verts.
  - **P2 – Discipline & Communication (19 déc. 2026) — clôt la Phase 3 (`docs/PLAN.md`)** :
    - `discipline-incident` & `discipline-sanction` : règle R3 strictement appliquée (permission `DISCIPLINE` uniquement, jamais de socle de propriété), soft delete incident, validation `endDate >= startDate`, `markSanctionGuardianNotifiedAction`, toutes les écritures auditées.
    - `announcement` & `announcement-delivery` + `modules/communication/publishAnnouncement.ts` : validation `CLASSROOM ⇔ classroomId`, résolution d'audience figée à la publication (`ALL_STAFF`, `ALL_GUARDIANS`, `CLASSROOM`, `INDIVIDUAL`) en 1 transaction, accusé de lecture (`markAnnouncementDeliveryReadAction` scopé `recipientId = auth.user.id`).
    - 11 actions RPC ajoutées dans `lib/rpc/actions.ts` ; `CACHE` et `CACHE_GRAPH` mis à jour (`DISCIPLINE_INCIDENT`, `DISCIPLINE_SANCTION`, `ANNOUNCEMENT`, `ANNOUNCEMENT_DELIVERY`).
    - Vérifié : `generate:types --all` (57 services), `generate:types-check`, `generate:naming`, `test:p2-comm` (2/2), `turbo ts:check` **8/8 packages verts**.
  - **Phase 4, Lot 4.1 – Caisse & Trésorerie (19 déc. 2026)** (`docs/implementation/PLAN-PHASE4-A.md`) :
    - Zéro migration Prisma : `CashSession` suit l'état ouvert via `closedAt IS NULL` ; `Expense` consigne le motif de rejet et les métadonnées de règlement dans `AuditLog.details`.
    - `cash-session` : `computeCashClosure` (centimes entiers, exclut annulés & non-CASH), ouverture atomique anti-doublon par `(schoolId, cashierId)`, clôture immuable (`notes` obligatoire si `difference !== 0`), audit systématique.
    - `modules/finance/recordPayment.ts` : rattachement automatique des paiements `CASH` à la session ouverte du caissier courant (ou `null` non bloquant avec avertissement UI ; session explicite vérifiée ouverte).
    - `expense-category` : CRUD + soft delete, unicité insensible à la casse par école, suppression refusée si dépenses actives rattachées.
    - `expense` + `modules/finance/{treasuryPolicy,treasurySummary}.ts` : machine à états pure `canTransitionExpense` (`PENDING → APPROVED | REJECTED`, `APPROVED → PAID`), séparation créateur ≠ approbateur, `getTreasurySummaryAction` (`[from, to)`, encaissements par méthode − dépenses `PAID`, `APPROVED` séparé en engagé à payer).
    - 14 actions RPC exposées dans `lib/rpc/actions.ts` ; `CACHE_GRAPH` mis à jour (`CASH_SESSION`, `EXPENSE_CATEGORY`, `EXPENSE`, invalidation `CASH_SESSION` sur `PAYMENT_RECORDED`/`PAYMENT_CANCELED`).
    - Desktop (`apps/desktop/src/screens/finance/`) : sous-onglets *Caisse* (`CashSessionPanel.tsx`) et *Dépenses & Trésorerie* (`ExpensesTreasuryPanel.tsx`) dans `FinanceTab.tsx`, avertissement hors-session dans `PaymentsPanel.tsx`, helpers/tests `lib/treasuryLot41.ts`.
    - Vérifié : `generate:types --all` (60 services), `generate:types-check`, `generate:naming`, `test:lot41-treasury` (7/7), desktop `bun test src` (50/50) et `vite build` (214 modules).
  - **T1a – Journal `seq`, pull incrémental & push unifié (19 déc. 2026)** (`docs/implementation/sync-v2.md`) :
    - Schéma (`sync.prisma` + migration `20261219120000_t1a_sync_journal`) : ajout de `SyncCursor(schoolId, lastSeq)` et `SyncChange(schoolId, entity, entityId, seq, op, changedAt)`.
    - Déclencheurs SQL (`post-migrate/80_sync_journal.sql`) : `sync_next_seq` sous verrou par école (D2), `sync_touch` `AFTER INSERT OR UPDATE OR DELETE` sur les 12 entités D4 (`TimetableSlot`, `TimePeriod`, `Enrollment`, `Classroom`, `ClassSubject`, `Subject`, `AcademicYear`, `Term`, `ClassCouncil`, `Evaluation`, `Grade`, `Attendance`) + propagation D4a (`Student`/`User` → `Enrollment`).
    - API : remplacement net (D7) de `/api/sync/roster` et `/api/sync/attendance` par `GET /api/sync/pull` (`modules/sync/{pullPolicy,pullSyncChanges}.ts`, projection par acteur D5, `hasMore`, `RESET`) et `POST /api/sync/push` (`modules/sync/pushRegistry.ts`, permissions RBAC par handler D7b).
    - Client (`packages/local-db` + `apps/teacher`) : schéma local v1 réécrit (`sync_state`, 12 tables synchronisées, `outbox` avec `depends_on`), `pullIncrementalSync` atomique (curseur + données en 1 tx SQLite, `RESET` préservant `outbox`), `pushPendingAttendances` sur `/api/sync/push`.
    - Vérifié : `prisma validate`, `hub:db:prepare` double passe sur PGlite, `test:t1a-sync` (5/5), `packages/local-db` (14/14), `turbo ts:check` **8/8 packages verts**.
  - **T1b – Notes & évaluations hors ligne (19 déc. 2026)** (`docs/implementation/sync-v2.md` §4) :
    - Politiques pures : `services/evaluation/policy.ts` (règles D11b 1–9 + `isSameEvaluationContent` D8b) et `services/grade/policy.ts` (`getGradeRejectionReason` D11/D12).
    - Handlers `modules/evaluation/{applyEvaluationOperation,applyGradeOperation}.ts` enregistrés dans `modules/sync/pushRegistry.ts` (`EVALUATION` et `GRADE`, concurrence optimiste stricte D9, audit avant/après, propagation de rejet sur `dependsOn` D8c).
    - Client (`packages/local-db`) : `gradesOutbox.ts` (`generateUuidV7`, `saveEvaluationLocally`, `recordGradeLocally` posant `depends_on` vers l'évaluation en attente, contrôle de bornes client, résolution de conflit `dismissRejectedGradeOutbox`) et `gradesSheetQueries.ts`.
    - Application enseignant (`apps/teacher`) : écran [GradesScreen.tsx](file:///c:/PROJECTS/PROJECT/PRODUCTIONS/EPE-SCHOOL/epe-school/apps/teacher/src/screens/GradesScreen.tsx) + `useGradesSheet.ts` + route `/notes` (création d'évaluation hors ligne, grille élèves × évaluation, badges en attente / synchronisé / verrouillé / rejeté + reprise valeur serveur).
    - Vérifié : `test:t1b-grades` (7/7), `packages/local-db` (16/16), `turbo ts:check` **8/8 packages verts**.
  - **T1c – Reconnexion par `hub_id` (Ed25519) & chiffrement local SQLCipher (19 déc. 2026)** (`docs/implementation/sync-v2.md` §5) :
    - Identité cryptographique du hub (**D13**) : `hub.rs` passe `EPE_HUB_ID` et `EPE_HUB_KEY_PATH` au sidecar ; Node (`apps/web/src/lib/hub/identity.ts`, `node:crypto` pur) génère/lit `hub-key.pem` (Ed25519) et expose `GET /api/hub/identity[?nonce=…]` (route publique, clé publique + empreinte SHA-256 + code court + signature du défi).
    - Garde IP locale & reconnexion (**D13 / D14**) : `packages/client/src/hubTrust.ts` (`@noble/ed25519` pour compatibilité WebView Android) vérifie `isLocalHubUrl` (10/8, 172.16/12, 192.168/16, 169.254/16, loopback, `.local`) et la signature Ed25519 avant tout envoi du jeton Bearer ; `reconnectHubById` écoute ≤ 8 s et met à jour silencieusement `StoredSession.hubUrl` (branché dans `apps/teacher/src/lib/syncApiFetch.ts` et `App.tsx`).
    - Chiffrement SQLCipher (**D15**, sans repli dégradé) : `crates/local-sqlite` activé avec `bundled-sqlcipher-vendored-openssl`, clé aléatoire 256 bits (`PRAGMA key = "x'…'"`, garde-fou `SELECT count(*) FROM sqlite_master` refusant toute mauvaise clé sans écraser la base) stockée dans le coffre OS via `tauri_client::session_token::load_or_create_local_db_key`. **Prérequis build Windows vérifié** : le `perl.exe` minimal de Git for Windows échoue (`Locale/Maketext/Simple.pm` absent) ; installer **Strawberry Perl** (`winget install StrawberryPerl.StrawberryPerl`) ou fournir OpenSSL précompilé via `OPENSSL_DIR` / `vcpkg` pour compiler `cargo test -p local-sqlite`.
  - **T1d – Réconciliation hub ↔ cloud & vue fondateur (19 déc. 2026)** (`docs/implementation/sync-v2.md` §6) :
    - Matrice normative des conflits par domaine gravée dans [docs/techs/sync-conflicts.md](file:///c:/PROJECTS/PROJECT/PRODUCTIONS/EPE-SCHOOL/epe-school/docs/techs/sync-conflicts.md) (**D19**).
    - Schéma (`sync.prisma` + migration `20261219130000_t1d_hub_replication`) : ajout de `ReplicationCursor(schoolId, hubId, target, lastReplicatedSeq, lastAckAt)`.
    - Réplication hub → cloud (**D16, D17, D18**) : `modules/sync/replicationPolicy.ts` (backoff exponentiel 1 s → 5 min, détection `RESET`, garde hub actif), `modules/sync/hubReplicator.ts` (réutilise `pullSyncChanges`, curseur avancé uniquement après accusé explicite) et récepteur cloud `POST /api/sync/replicate` (idempotence `SyncReceipt` avec `deviceId = hubId`).
    - Vue fondateur multi-sites en lecture seule (**D20**) : `modules/founder/founderOverview.ts` + `GET /api/founder/overview` (rôle `FOUNDER`, agrégats effectifs actifs, encaissements, impayés et état hub par site).
    - Vérifié : `prisma validate`, `hub:db:prepare` double passe sur PGlite, `test:t1d-replication` (3/3), `turbo ts:check` **8/8 packages verts**.
  - **Phase 4, Lot 4.2 – Rentrée rapide & Import/Export (19 déc. 2026)** (`docs/implementation/PLAN-PHASE4-A.md`) :
    - **4.2.a Réinscription en lot** : `modules/admission/{promoteClassroomPolicy,promoteClassroom}.ts` + `promoteClassroomAction` (RPC exposé) : dry-run / commit en 1 transaction par classe, idempotent (élèves déjà inscrits ignorés), `finalDecision` manquante jamais devinée, génération des `StudentFee` de l'année cible + assistant 3 étapes `PromotionTab.tsx` dans `ClassroomsScreen.tsx`.
    - **4.2.b Import des notes (`ImportKind.GRADES`)** : `modules/import/{policy,runImport}.ts` étendus (`matricule`, `ABS`→`ABSENT`, `DISP`→`EXCUSED`, contrôle `isLocked` & `maxScore`, upsert sur `(evaluationId, enrollmentId)`, blocage sur erreurs sauf `skipErrorRows: true`, téléchargement CSV des erreurs dans `ImportTab.tsx`).
    - **4.2.c Export CSV client** : `apps/desktop/src/lib/exportTable.ts` (UTF-8 BOM, `;`, CRLF, échappement RFC 4180, anti-injection de formules `= + - @`) branché dans `PaymentsPanel.tsx`, `OverduePanel.tsx` et `ImportTab.tsx`.
    - Vérifié : `test:lot42-import-promote` (4/4), desktop `bun test src` (53/53), `vite build`, `turbo ts:check` **8/8 packages verts**.

- **Photo de l'élève (19 déc. 2026)** : stockée sur `User.avatarUrl` (chemin relatif versionné `schools/<schoolId>/avatars/<userId>-<version>`, règles dans `services/user/avatar.policy.ts`). Le hub garde les fichiers sur disque (`AVATAR_DIR`, sinon à côté de la base PGlite) en deux variantes carrées (`full` 480 px, `thumb` 96 px) recadrées par le client ; Cloudinary est un miroir facultatif (`CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET`, API REST signée dans `lib/avatars/cloudinary.ts`) : envoi en arrière-plan, marqueur `.cloud-pending` tant qu'il n'a pas abouti, relance à chaque nouvelle photo, et restauration depuis Cloudinary si le fichier local manque. Routes HTTP hors RPC (multipart), **transport seulement** (session + droit, lecture du corps, appel du module ; la logique vit dans `modules/student/studentPhoto.ts` — `replaceStudentPhoto`, `removeStudentPhoto` — et `modules/avatar/readAvatar.ts`, le multipart est lu par `lib/avatars/form.ts`) : `POST|DELETE /api/students/[studentId]/photo` (permission `STUDENT`/`UPDATE`, audit `STUDENT_PHOTO`) et `GET /api/avatars/<chemin>?size=thumb|full` (membres de l'école propriétaire, cache immuable). Desktop : `lib/avatars.ts` (cache mémoire + Cache API du webview, `useAvatarSrc`), `PhotoField` dans la fiche (à l'admission, la photo est envoyée après la création), `Avatar` de `@epe/ui` accepte `src`. Vérifié : `test:avatar` (8/8), `bun test src` (45/45), `ts:check` web et desktop OK.

## 6. Pièges et limites connus
- L'application enseignant garde l'adresse IP du hub : si elle change, il faut se déconnecter (en ligne) puis rechoisir le serveur.
- La base locale des clients n'est **pas chiffrée** (SQLCipher à décider).
- Enseignants : pas de modification du nom ou du courriel, pas d'habilitations (`TeacherSubject`).
- Suivi des connexions : l'identifiant d'appareil vient du client (repérage, pas preuve) ; l'IP dépend de ce que le serveur reçoit (127.0.0.1 en local, absente derrière certains proxys) ; `lastActivityAt` n'est mis à jour qu'au choix de l'école ; les tentatives échouées ne sont pas tracées ; pas de réinitialisation de mot de passe par l'école.
- **PGlite (une seule connexion)** : dans un `prisma.$transaction`, ne jamais appeler `prisma` hors de `tx` (ni un autre service) ; la requête attend la fin de la transaction et bloque jusqu'au délai de 5 s. Faire ces contrôles avant la transaction.
- Le verrou consultatif de l'emploi du temps n'est testé que sur PGlite.
- Seule la date du jour est appelable ; les effectifs doivent avoir été chargés en ligne auparavant.
- La session garde l'adresse IP du hub distant : si elle change, il faut rechoisir le serveur.
- Les scripts de génération utilisent `process.cwd()` : les lancer depuis `apps/web/`.
- Dans le bac à sable distant, `binaries.prisma.sh` et les polices Google sont bloqués. Contournement Prisma utilisé en sandbox : `PRISMA_SCHEMA_ENGINE_BINARY=/bin/true DATABASE_URL=postgresql://x:x@localhost:5432/x bunx prisma generate`, puis `bunx next typegen`.
- Bac à sable : avec `cargo` 1.97 (rustup) et les paquets `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, le workspace Tauri compile sous Linux. La cible Windows ne peut pas y être compilée.
- `.cargo/config.toml` est commité avec `target-dir = "D:/cargo-target/epe-school"` : propre à la machine du propriétaire. Ailleurs, définir `CARGO_TARGET_DIR`.
- `keyring` (mode par défaut) ne gère pas Android : prévoir un autre stockage du jeton pour l'application enseignant.
- Les retours d'actions `{data}|{error}` ne se narrow pas avec `'data' in r` (TS normalise en `data?: undefined`) : utiliser `hasData(r)` de `@epe/types`.
- `authAccess` renvoie `{ error, status }` mais les actions exposent que `error` ; le 401 est décidé dans le transport RPC (`authenticate`), pas par l'action.
- `ApiClient` est exporté depuis `apps/web` ; le desktop l'importe en type seul (alias TS). Un bundle de déclarations dédié (tsup, comme attendancy) reste à faire.
- Si une base Postgres existante a été créée sans dossier de migrations, `prisma migrate dev` proposera de la réinitialiser.
- Deux années scolaires qui se chevauchent affichent actuellement « Erreur interne » au lieu d'un message métier traduit.

- Le hub embarqué s'arrête avec l'application (pas de service en arrière-plan) : l'appareil hôte doit garder l'app ouverte. Changer de serveur arrête le hub et coupe les autres appareils, sans demande de confirmation.
- Le build `next build` télécharge les polices Google (réseau requis au build, pas à l'exécution) ; dans le sandbox elles étaient retirées temporairement (non commité).
- Taille de l'installateur : standalone ~95 Mo + Node ~80 Mo ; chemins profonds de `node_modules/.bun` à surveiller pour NSIS (limite de chemin Windows).
- Balise UDP : non testée sur de vrais appareils (point d'accès Android, Windows, pare-feu Windows qui peut bloquer l'écoute UDP).
- Photos : les routes d'envoi et de lecture ne passent pas par le RPC JSON (donc hors liste `ACTIONS`) ; Cloudinary est en lecture publique par identifiant (chemin avec UUID, non devinable mais pas privé) ; pas de purge des anciennes entrées du cache des clients ; le hub n'est pas joignable hors LAN/Internet, donc pas de photo sans lui ; envoi hors ligne depuis un client non géré (file d'attente à faire) ; seules les photos d'élèves sont branchées (enseignants, tuteurs, logo de l'école : même mécanisme à réutiliser).

## 7. Prochaines étapes
1. **Phase 4 — Lots métier exécutables (`docs/implementation/PLAN-PHASE4-A.md`)** :
   - ~~Lot 4.1 – Caisse & Trésorerie~~ : **livré**.
   - **Lot 4.2 – Rentrée rapide & Tabulaire** : réinscription en lot (`Enrollment.finalDecision`), import notes `ImportKind.GRADES` (sur `import-batch`), exports CSV côté client.
   - **Lot 4.3 – Écrans Discipline, Annonces & Vacataires** : UI `apps/desktop` sur les services P2 livrés + suivi horaire `VACATAIRE`.
2. **Chantiers techniques structurants (`docs/PLAN-PHASE4.md`, Partie B — en attente de plans d'implémentation du propriétaire, ne pas improviser)** :
   - **T1** Synchro avancée (`seq`, hub LAN ↔ cloud, notes hors ligne, `hub_id`, SQLCipher) ; **T2** Stockage fichiers `Document` ; **T3** Moteur PDF hors ligne ; **T4** Moteur modèles Word `.docx` ; **T5** Passerelles SMS/WhatsApp & webhooks Mobile Money ; **T6** Appels & messagerie interne.
3. **Application enseignant** : retrouver le hub par son identifiant quand son IP change ; chiffrement de la base locale.
4. **Synchro, suite** : journal `seq` et pull par curseur, notes hors ligne, repli hub → cloud, tests de conflits.
5. **Android** (après la version desktop) : stockage du jeton, permissions réseau.

## 8. Questions encore ouvertes pour le propriétaire
- Mobile Money et notifications SMS : hors périmètre hors ligne, à cadrer plus tard.