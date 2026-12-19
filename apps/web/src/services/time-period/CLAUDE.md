# TimePeriod (time-period)

Service du modèle `TimePeriod` (grille horaire de l'école) — norme : `skills/service-module-pattern/SKILL.md`.

## Fichiers

| Fichier | Rôle |
|---------|------|
| `actions/index.ts` | Barrel exports des actions |
| `actions/time-period.mutations.ts` | Écritures serveur (`TIMETABLE` CREATE/UPDATE/DELETE) |
| `actions/time-period.queries.ts` | Lectures serveur exposées au frontend |
| `cache.ts` | `TIME_PERIOD_GRAPH` (invalide aussi `TIMETABLE_SLOT` à la mise à jour) |
| `database/index.ts` | Barrel interne |
| `database/time-period.mutations.ts` | Requêtes Prisma + `invalidateEvent` |
| `database/time-period.queries.ts` | Lectures cachées + `getTimePeriodForSlot` (non cachée) |
| `generated.types.ts` | DTOs de lecture |
| `index.ts` | Point d'entrée public (actions + types) |
| `server.ts` | Barrel server-only (`getTimePeriodForSlot` utilisé par `timetable-slot`) |
| `types.ts` | DTOs et types du domaine |
| `validation.ts` | Schémas Valibot (`HH:mm`, `validateWithId`) |

## Règles propres au service
- Contraintes SQL (`40_timetable.sql`) : format `HH:MM`, `startTime < endTime`, exclusion GiST sans chevauchement par école.
- `isBreak = true` : une période de pause ne peut pas recevoir de `TimetableSlot` (contrôlé dans `timetable-slot`).
- Une seule grille par école (décision D1 de `docs/PLAN.md`).
