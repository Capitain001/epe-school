# StudentExit (student-exit)

Service du modèle `StudentExit` (radiation, transfert, fin de cycle, exclusion) — norme : `skills/service-module-pattern/SKILL.md`.

## Règles propres au service
- Enregistrement atomique (`modules/admission/recordStudentExit.ts`) : crée `StudentExit`, clôture toutes les `Enrollment` actives (`leftAt = exitDate`) et met à jour `Student.status` (`policy.ts`), le tout en UNE transaction + audit.
- Droits : `STUDENT`/`READ` et `STUDENT`/`UPDATE`.
