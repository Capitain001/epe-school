# Migration Capacitor/SQLite → Tauri + LAN offline

## Constat (code actuel)
- Mono-package : Next.js 16.5.0 (passé en 16.5.1, dernière stable), Prisma 7 + Postgres, Better Auth.
- Offline = `packages/local-db` (Capacitor SQLite chiffré) + outbox + `/api/sync/{roster,attendance}`.
  Aucun shell Capacitor n'existe dans le dépôt : rien à migrer côté natif, seulement à remplacer.
- Le client parle déjà HTTP au backend (`/api/sync/*`) : la séparation backend/clients est amorçable.

## Référence (attendancy)
- Monorepo bun + Turbo : `apps/{web,desktop,teacher}`, `packages/{types,rpc,auth,cache,ui,app,db}`, `crates/chat/relay`.
- Clients Tauri = Vite + React ; ils n'importent jamais Prisma ni les server actions.
- RPC : allowlist `ACTIONS` → `POST /api/rpc/<action>` + Bearer → wrappers générés dans `packages/rpc`.
- LAN : crate Rust `chat-relay` (balise UDP `BEACON_PORT`, hôte annonce, invités écoutent, jeton obligatoire).

## Architecture cible
```
epe-school/
├── apps/
│   ├── web/        Next.js (backend + web) — contenu actuel de src/, prisma/, scripts/
│   └── desktop/    Vite + React + Tauri v2 (poste école + enseignants)
├── packages/
│   ├── types/      DTO et contrat RPC (sans Prisma)
│   ├── rpc/        wrappers générés
│   ├── auth/       client Better Auth + transport Bearer
│   ├── cache/      React Query + persistance IndexedDB
│   ├── local-db/   outbox + sync (driver SQLite Tauri à la place de Capacitor)
│   └── ui/         composants à plat (rounded-xs, sans cards de formulaire)
├── crates/
│   ├── lan-discovery/   balise UDP, liste des hôtes (repris de chat-relay)
│   └── lan-host/        sidecar : lance/supervise le backend sur le poste hôte
└── src-tauri (par app)  commandes fines : découverte, stockage sécurisé, sidecar
```

## Modèle LAN + hors ligne total (révisé)
Trois niveaux, un seul protocole de synchro :
- **Client** (apk/exe enseignant) : SQLite local (Tauri) limité au sous-ensemble utile hors ligne (effectifs, appel, saisie de notes) + outbox. Fonctionne sans LAN ni Internet.
- **Hub école** (poste secrétariat) : même backend que le cloud, base légère. Source de vérité pendant les coupures Internet.
- **Cloud** (optionnel) : Next.js + Postgres. Reçoit le journal du hub, sert l'accès distant.
Un client pousse son outbox vers **le premier hub joignable** (LAN, sinon cloud), puis tire les changements depuis son curseur.

Protocole : ids générés côté client (UUID v7), opérations idempotentes (`operationId`), journal serveur à `seq` monotone, pull `since=seq`, suppressions logiques. Conflits : dernier écrivain par champ pour les fiches ; règles métier avec rejet motivé pour appel, effectifs, notes verrouillées ; paiements en ajout seul.

### ElectricSQL : écarté
- C'est une synchro en lecture seule (« Electric does not do write-path sync ») : l'outbox serait à écrire de toute façon.
- Il exige un vrai Postgres source (réplication logique), donc n'allège pas l'hôte.
- Electric Cloud est arrêté (sept. 2026) et l'équipe a rejoint Databricks : risque de pérennité.

### Base du hub : PGlite plutôt que SQLite
- SQLite sur le hub oblige à dupliquer le schéma Prisma (dialecte, enums) et les services : deux backends à maintenir.
- PGlite est du Postgres : schéma et services conservés. Limite : une seule connexion, donc accès sérialisé (suffisant pour une école).
- À valider par un prototype (non vérifié ici) : Prisma 7 sur PGlite, et sa persistance sur disque en sidecar Node.
- Repli si le prototype échoue : SQLite côté hub avec un schéma dédié et une couche de synchro manuelle.

## Phases
1. ✅ Next 16.5.1 ; monorepo (`apps/web`, workspaces bun, turbo). Commandes à lancer depuis `apps/web/` (les générateurs utilisent `process.cwd()`).
2. ✅ (CRUD) `packages/types` + `packages/rpc` + registre RPC (`docs/techs/rpc.md`) ; reste : migrer `/api/sync/*`. Ancien libellé : `packages/types` + registre RPC + route `/api/rpc/[action]` ; migrer `/api/sync/*` dessus.
3. ✅ (socle) `apps/desktop` Tauri v2 : connexion + classes via `packages/rpc` (`docs/techs/desktop.md`) ; reste : écrans élèves/structure, stockage sécurisé du jeton.
4. Prototype hub PGlite (Prisma 7) puis crates `lan-discovery` et `lan-host` ; écran de connexion au hub.
5. Remplacer `capacitorLocalDatabase.ts` (SQLite Tauri) et généraliser l'outbox au-delà de l'appel (CRUD).
6. Résolution de conflits des écritures hors ligne + tests.

## Points à trancher
- Liste exacte des actions autorisées hors ligne côté enseignant (appel, notes, autre ?).
- Qui fait foi quand hub et cloud divergent (proposé : le hub pendant la coupure, fusion par journal ensuite).

## Limite rencontrée
Le bac à sable ne peut pas télécharger les binaires Prisma : `prisma generate` et `ts:check` n'ont pas pu être validés après le bump de Next.
