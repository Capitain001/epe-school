# TeacherSubject (teacher-subject)

Service du modèle `TeacherSubject` (habilitations matière des enseignants) — norme : `skills/service-module-pattern/SKILL.md`.

## Règles propres au service
- Vérifie que l'enseignant est actif (`isTeacherActive`) avant la création.
- Unicité `(teacherId, subjectId)` + FK composites `(teacherId, schoolId)` et `(subjectId, schoolId)`.
- Droits : `TEACHER`/`READ` pour la lecture, `TEACHER`/`UPDATE` pour ajouter/retirer une habilitation.
