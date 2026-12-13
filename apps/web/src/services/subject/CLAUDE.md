# Subject (subject)

Service du modèle `Subject` — norme : skills/service-module-pattern/SKILL.md.

## Fichiers

| Fichier | Rôle |
|---------|------|
| `actions/index.ts` | Barrel exports des actions |
| `actions/subject.mutations.ts` | Écritures serveur (Validation + AuthGuard) |
| `actions/subject.queries.ts` | Lectures serveur exposées au frontend |
| `cache.ts` | <SERVICE>_GRAPH : événement → tags à invalider |
| `database/index.ts` | Barrel interne (non exporté) |
| `database/subject.mutations.ts` | Requêtes Prisma (tryConstraint + invalidateEvent) |
| `database/subject.queries.ts` | Requêtes Prisma (lectures avec cache) |
| `generated.types.ts` | Types générés automatiquement (DTOs de lecture) |
| `index.ts` | Point d'entrée du service (export actions + types) |
| `types.ts` | DTOs et types du domaine |
| `validation.ts` | Schémas Valibot |
## Règles propres au service
- TODO : invariants métier de `Subject` (déplacer les règles pures dans `policy.ts`).
