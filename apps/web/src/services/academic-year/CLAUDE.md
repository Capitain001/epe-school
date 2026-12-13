# Academic year service

Owns school-scoped academic year records.

## Current capabilities

- Read all academic years for the active school.
- Create an academic year with a validated date range and a date-derived name with optional suffix.
- Edit an academic year while keeping its periods within the updated dates.
- Set exactly one existing school year as current.

All client access goes through `actions/`. The school scope comes from
`authAccess`; it is never accepted from the input.

## Fichiers

| Fichier | Rôle |
|---------|------|
| `actions/academic-year.mutations.ts` | Écritures serveur (Validation + AuthGuard) |
| `actions/academic-year.queries.ts` | Lectures serveur exposées au frontend |
| `actions/index.ts` | Barrel exports des actions |
| `cache.ts` | <SERVICE>_GRAPH : événement → tags à invalider |
| `database/academic-year.mutations.ts` | Requêtes Prisma (tryConstraint + invalidateEvent) |
| `database/academic-year.queries.ts` | Requêtes Prisma (lectures avec cache) |
| `database/index.ts` | Barrel interne (non exporté) |
| `generated.types.ts` | Types générés automatiquement (DTOs de lecture) |
| `index.ts` | Point d'entrée du service (export actions + types) |
| `policy.ts` | Règles d'autorisation métier |
| `server.ts` | Fichier interne |
| `types.ts` | DTOs et types du domaine |
| `validation.ts` | Schémas Valibot |
