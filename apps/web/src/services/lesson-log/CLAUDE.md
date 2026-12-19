# LessonLog (lesson-log)

Service du modèle `LessonLog` (cahier de textes par créneau × date) — norme : `skills/service-module-pattern/SKILL.md`.

## Règles propres au service
- Unique sur `(slotId, date)`, vérifie que l'enseignant auteur (`authorId`) est actif dans `schoolId`.
- Droits : `TIMETABLE`/`READ` et `TIMETABLE`/`UPDATE`.
