# Classroom (classroom)

Service du modèle `Classroom` — norme : skills/service-module-pattern/SKILL.md.

## Fichiers

| Fichier | Rôle |
|---------|------|
| `actions/classroom.mutations.ts` | Écritures serveur (Validation + AuthGuard) |
| `actions/classroom.queries.ts` | Lectures serveur exposées au frontend |
| `actions/index.ts` | Barrel exports des actions |
| `cache.ts` | <SERVICE>_GRAPH : événement → tags à invalider |
| `database/classroom.mutations.ts` | Requêtes Prisma (tryConstraint + invalidateEvent) |
| `database/classroom.queries.ts` | Requêtes Prisma (lectures avec cache) |
| `database/index.ts` | Barrel interne (non exporté) |
| `generated.types.ts` | Types générés automatiquement (DTOs de lecture) |
| `index.ts` | Point d'entrée du service (export actions + types) |
| `policy.ts` | Règles d'autorisation métier |
| `server.ts` | Fichier interne |
| `types.ts` | DTOs et types du domaine |
| `validation.ts` | Schémas Valibot |
## Règles propres au service
- TODO : invariants métier de `Classroom` (déplacer les règles pures dans `policy.ts`).
