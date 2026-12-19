# SlotException (slot-exception)

Service du modèle `SlotException` (annulations, remplacements et déplacements ponctuels sur un créneau × date) — norme : `skills/service-module-pattern/SKILL.md`.

## Règles propres au service
- `SUBSTITUTED` exige un `substituteTeacherId` actif ; `MOVED` exige `roomId` ou `periodId`.
- Si `periodId` est renseigné, refuse une `TimePeriod` marquée `isBreak = true`.
- Droits : `TIMETABLE`/`READ` et `TIMETABLE`/`UPDATE`.
