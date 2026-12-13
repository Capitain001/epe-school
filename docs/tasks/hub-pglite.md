# Prototype hub PGlite (résultats)

Spike réalisé hors dépôt (dossier jetable) : Prisma 7.10.1 (`prisma-client`) + `@electric-sql/pglite` 0.6.3 + `pglite-prisma-adapter` 0.7.2, Node 22.

## Vérifié
- Le client Prisma 7 fonctionne sur PGlite via l'adaptateur (`new PrismaClient({ adapter: new PrismaPGlite(pg) })`).
- `upsert`, 5 `create` simultanés, `$transaction` interactive : OK.
- Persistance disque (`new PGlite('/chemin/pgdata')`) : les données survivent au redémarrage (6 puis 11 lignes). Dossier de données vide ≈ 39 Mo.
- Fonctionnalités utilisées par le schéma : extension `btree_gist` (`@electric-sql/pglite/contrib/btree_gist`), triggers plpgsql, colonnes `daterange`, contrainte d'exclusion : OK (équivalent de `post-migrate/30_academic.sql`).

## Intégré et vérifié (13/12/2026)
- `DB_DRIVER=pglite` + `PGLITE_DATA_DIR` : `lib/prisma.ts` bascule sur PGlite ; `instrumentation.ts` applique les migrations puis `post-migrate/*.sql` au démarrage.
- Migration initiale `prisma/migrations/20261213000000_init` (55 tables, schémas `public` + `billing`), produite avec `@prisma/schema-engine-wasm` (même commit moteur que Prisma 7.10.1).
- `next build` puis `next start` sur PGlite : inscription d'une école, connexion Better Auth, RPC (année, matière, élèves, inscriptions), doublon traduit, effectif max respecté sous 10 inscriptions simultanées, données intactes après `kill -9`.
- Charge locale : 100 créations simultanées en 1,6 s ; 200 lectures simultanées (~100 élèves) p50 1,2 s, max 2,2 s.
- Une transaction bloque les autres requêtes (pas de lecture sale). Conséquence : ne jamais appeler `prisma.` (hors `tx`) dans un `$transaction` interactif, cela bloquerait jusqu'à expiration.

## Lancer un hub (depuis `apps/web`)
```sh
export DB_DRIVER=pglite PGLITE_DATA_DIR=.hub-data BETTER_AUTH_SECRET=... BETTER_AUTH_URL=http://<ip-du-hub>:3000
bun run hub:db:prepare   # optionnel : le serveur le fait aussi au démarrage
bun run db:seed          # plans SaaS (requis à l'inscription) + école de démo
bun run build && bun run start
```
Un seul processus à la fois sur un même `PGLITE_DATA_DIR` : arrêter le serveur avant `hub:db:prepare` ou `db:seed`.

## Reste à faire
- Empaqueter le hub en sidecar (`standalone`) et le superviser (`crates/lan-host`).
- Semer uniquement les plans sur un hub réel (le seed crée aussi une école de démo).
- Mesurer avec de vrais appareils et un volume d'une année complète ; sauvegarde du dossier de données.
- Les violations d'exclusion (chevauchement d'années) renvoient « Erreur interne » : `TRIGGER_ERROR` est vide (vaut aussi pour Postgres).

## Décision
PGlite retenu pour le hub.
