# Prototype hub PGlite (résultats)

Spike réalisé hors dépôt (dossier jetable) : Prisma 7.10.1 (`prisma-client`) + `@electric-sql/pglite` 0.6.3 + `pglite-prisma-adapter` 0.7.2, Node 22.

## Vérifié
- Le client Prisma 7 fonctionne sur PGlite via l'adaptateur (`new PrismaClient({ adapter: new PrismaPGlite(pg) })`).
- `upsert`, 5 `create` simultanés, `$transaction` interactive : OK.
- Persistance disque (`new PGlite('/chemin/pgdata')`) : les données survivent au redémarrage (6 puis 11 lignes). Dossier de données vide ≈ 39 Mo.
- Fonctionnalités utilisées par le schéma : extension `btree_gist` (`@electric-sql/pglite/contrib/btree_gist`), triggers plpgsql, colonnes `daterange`, contrainte d'exclusion : OK (équivalent de `post-migrate/30_academic.sql`).

## Non vérifié (à faire dans un environnement avec le moteur Prisma)
- Schéma complet du projet (multi-schéma `public` + `billing`, index partiels) : le DDL vient de `prisma migrate`, dont le schema-engine est inaccessible dans mon bac à sable.
- Better Auth (`prismaAdapter`) et `use cache` de Next sur ce driver ; `next build` avec PGlite (`serverExternalPackages`).
- Charge : PGlite est mono-connexion, les requêtes sont sérialisées ; à mesurer avec ~20 appareils (appel simultané).

## Intégration prévue
`apps/web/src/lib/prisma.ts` : choisir l'adaptateur selon `DB_DRIVER` (`pg` par défaut, `pglite` sur le hub avec `PGLITE_DATA_DIR`). Au démarrage du hub : appliquer les migrations + `prisma/post-migrate/*.sql`, puis servir Next en `standalone`.

## Décision
PGlite retenu pour le hub tant que le schéma complet et la charge passent ; sinon repli SQLite (schéma dédié + synchro manuelle).
