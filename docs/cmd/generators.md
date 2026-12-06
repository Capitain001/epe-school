# Générateurs (`scripts/generate/`)

Outillage du skill [`service-module-pattern`](../../skills/service-module-pattern/SKILL.md), repris
de la version universitaire (attendancy) et adapté à epe-school : scope `schoolId`, Prisma 7 +
schémas multi-fichiers (`prisma/schemas/`), cache `'use cache'`, Valibot + `validateWithId`.

Tous les scripts se lancent **depuis la racine du projet** (`process.cwd()` sert de racine).

| Commande | Rôle |
|---|---|
| `bun run service:create <nom>` | Scaffold d'un service + enregistrement dans `key.ts` / `graph.ts` |
| `bun run generate:types <service…>` / `--all` | Écrit `generated.types.ts` (`<Fn>Dto`) depuis `database/` |
| `bun run generate:types-check` | Vérifie qu'aucun `Awaited<ReturnType<…>>` n'est défini hors `generated.types.ts` |
| `bun run generate:naming [service…]` | Rappel des conventions : `get*` (jamais `list*`), `remove*`/`*_REMOVED` (soft), `delete*`/`*_DELETED` (hard) |
| `bun run generate:db` | Écrit `src/generated/db-constraints.ts` (`DATABASE_CONSTRAINTS`) |
| `bun run generate:api <service…>` / `generate:api:sync` | Écrit `.api/` (signatures, cache, graphe d'appels) ; `--check` valide le graphe |
| `bun run generate:context` / `generate:context-check` | Synchronise le tableau « Fichiers » des `CLAUDE.md` de service |
| `bun run test:generators` | Tests unitaires (rendu des contraintes, lecture du schéma Prisma) |

## `service:create`

```bash
bun run service:create teacher-note --model=Note --cache=TEACHER_NOTE --life=short
```

Options : `--model=` (défaut : PascalCase du nom) · `--cache=` (défaut : SCREAMING_SNAKE) ·
`--life=short|long|max` · `--soft-delete` / `--hard-delete` (défaut : détecté via `deletedAt`) ·
`--global` (modèle sans `schoolId`) · `--plural=` · `--server` (génère `server.ts`) ·
`--no-cache-register` · `--dry-run` · `--force`.

Le générateur lit `prisma/schemas/*.prisma` : champs saisissables, enums, présence de `schoolId` /
`deletedAt`. Il produit du **code actif** (pas de mode commenté) : `database/`, `actions/`,
`validation.ts`, `types.ts`, `cache.ts`, `CLAUDE.md`, et ajoute `CACHE.<KEY>` dans
`src/cache/server/key.ts` (avant le marqueur `⚠ À ÉTENDRE`) + l'import et le spread du `*_GRAPH`
dans `graph.ts`. Rejouable : une entrée déjà présente n'est jamais dupliquée.

À compléter à la main après le scaffold : rôles ou `{ permission }` d'`authAccess`, valeur
`resource` de l'audit (doit exister dans l'enum Prisma `Resource`), règles métier (`policy.ts`),
`PermissionResource` si la ressource est protégée par des fonctions, ligne dans `SERVICE_CONTEXT.md`.

Ensuite : `bun run generate:types <service>` → `bun run ts:check` → `bun run generate:api <service>`.

## `generate:db`

Dérive les noms de contraintes `…_key` / `…_fkey` depuis le schéma Prisma (conventions de nommage
Prisma, sans base de données) et les expose en `DATABASE_CONSTRAINTS.UNIQUES.<NOM>` /
`.FOREIGN_KEYS.<NOM>`. Avec Prisma 7 + `@prisma/adapter-pg`, `tryConstraint` reçoit le **nom** de la
contrainte (ex. `AcademicYear_schoolId_name_key`) : ces constantes permettent d'indexer les messages
de `CONSTRAINT_ERROR` par ce nom, avec vérification à la compilation.

- `--from-db` : lit le catalogue Postgres (`DATABASE_URL`, base migrée) au lieu du schéma — à
  préférer si un nom dépasse 63 caractères (Postgres tronque ; le script avertit).
- `--check` : échoue si le fichier est obsolète (CI).

## Limites connues

- Le parseur Prisma est volontairement minimal : un modèle par bloc `model X { … }` multi-lignes,
  champs sur une ligne.
- `generate:api` signale en « nested » les modèles scopés par relation (`Guardian`, `GuardianStudent`,
  `Message`, `ChannelMember`…) : ajuster `SCHOOL_ID_CHECK` dans `scripts/generate/api/config.ts`.
