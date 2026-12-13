# ClassSubject (class-subject)

Service du modèle `ClassSubject` — norme : skills/service-module-pattern/SKILL.md.

## Fichiers

| Fichier | Rôle |
|---------|------|
| `actions/class-subject.mutations.ts` | Écritures serveur (Validation + AuthGuard) |
| `actions/class-subject.queries.ts` | Lectures serveur exposées au frontend |
| `actions/index.ts` | Barrel exports des actions |
| `cache.ts` | <SERVICE>_GRAPH : événement → tags à invalider |
| `database/class-subject.mutations.ts` | Requêtes Prisma (tryConstraint + invalidateEvent) |
| `database/class-subject.queries.ts` | Requêtes Prisma (lectures avec cache) |
| `database/index.ts` | Barrel interne (non exporté) |
| `generated.types.ts` | Types générés automatiquement (DTOs de lecture) |
| `index.ts` | Point d'entrée du service (export actions + types) |
| `types.ts` | DTOs et types du domaine |
| `validation.ts` | Schémas Valibot |
## Règles propres au service
- TODO : invariants métier de `ClassSubject` (déplacer les règles pures dans `policy.ts`).
