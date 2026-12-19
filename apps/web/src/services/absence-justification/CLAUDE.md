# AbsenceJustification (absence-justification)

Service du modèle `AbsenceJustification` — norme : `skills/service-module-pattern/SKILL.md`.

## Règles propres au service
- Contraintes SQL (`40_timetable.sql`) : `toDate >= fromDate`, `PENDING ⇔ reviewedById IS NULL AND reviewedAt IS NULL`.
- Approbation (`modules/attendance/reviewJustification.ts`) : passe les `Attendance` `ABSENT`/`LATE` de l'inscription dans `[fromDate, toDate]` à `justified = true` dans la même transaction + audit.
- Droits : `ATTENDANCE` (`READ` / `CREATE` / `UPDATE`).
