# TimetableSlot (timetable-slot)

Service du modèle `TimetableSlot` — norme : skills/service-module-pattern/SKILL.md.

## Fichiers

| Fichier | Rôle |
|---------|------|
| `actions/index.ts` | Barrel exports des actions |
| `actions/timetable-slot.mutations.ts` | Écritures serveur (Validation + AuthGuard) |
| `actions/timetable-slot.queries.ts` | Lectures serveur exposées au frontend |
| `cache.ts` | <SERVICE>_GRAPH : événement → tags à invalider |
| `database/index.ts` | Barrel interne (non exporté) |
| `database/timetable-slot.mutations.ts` | Requêtes Prisma (contrôle des chevauchements + invalidateEvent) |
| `database/timetable-slot.queries.ts` | Requêtes Prisma (liste cachée ; lectures de l'appel et de la synchro, non cachées) |
| `generated.types.ts` | Types générés automatiquement (DTOs de lecture) |
| `index.ts` | Point d'entrée du service (export actions + types) |
| `policy.ts` | Règles pures (heures, chevauchement, conflits) |
| `server.ts` | Barrel server-only (autres services / modules) |
| `types.ts` | DTOs et types du domaine |
| `validation.ts` | Schémas Valibot |
## Règles propres au service
- Aucune contrainte SQL n'empêche les chevauchements : à l'écriture, la classe, l'enseignant et la salle ne peuvent pas avoir deux créneaux qui se chevauchent le même jour (`findSlotConflicts`, bords contigus autorisés). Le contrôle se fait dans la transaction, sous un verrou consultatif par école.
- ⚠ Dans une transaction, **n'utiliser que `tx`** : sur le hub (PGlite, une seule connexion) une requête hors `tx` attend la fin de la transaction et bloque jusqu'au délai (5 s). Les contrôles d'existence (`isTeacherActive`, `isClassroomActive`, `getTimePeriodForSlot`) se font avant d'ouvrir la transaction.
- Les horaires proviennent de `TimePeriod` (`periodId`). Une période marquée `isBreak = true` est refusée. Jour 1–7 (l'interface propose lundi–samedi).
- Retrait = soft delete (les pointages déjà saisis gardent leur référence). Droit requis : `TIMETABLE`/`UPDATE` pour modifier **et** retirer (la fonction « Scolarité » n'a pas `DELETE`).
- Les fonctions d'appel et de synchro (`getTimetableSlotForAttendance`, `getTeacherTimetableSlots`) ne sont pas cachées : la saisie ne doit jamais lire un créneau périmé.
