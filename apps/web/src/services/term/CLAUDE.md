# Term (term)

Service du modèle `Term` — norme : skills/service-module-pattern/SKILL.md.

## Fichiers

| Fichier | Rôle |
|---------|------|
| `actions/index.ts` | Barrel exports des actions |
| `actions/term.mutations.ts` | Écritures serveur (Validation + AuthGuard) |
| `actions/term.queries.ts` | Lectures serveur exposées au frontend |
| `cache.ts` | <SERVICE>_GRAPH : événement → tags à invalider |
| `database/index.ts` | Barrel interne (non exporté) |
| `database/term.mutations.ts` | Requêtes Prisma (tryConstraint + invalidateEvent) |
| `database/term.queries.ts` | Requêtes Prisma (lectures avec cache) |
| `generated.types.ts` | Types générés automatiquement (DTOs de lecture) |
| `index.ts` | Point d'entrée du service (export actions + types) |
| `policy.ts` | Règles d'autorisation métier |
| `server.ts` | Exports database réservés aux autres services serveur |
| `types.ts` | DTOs et types du domaine |
| `validation.ts` | Schémas Valibot |
## Règles propres au service
- TODO : invariants métier de `Term` (déplacer les règles pures dans `policy.ts`).
