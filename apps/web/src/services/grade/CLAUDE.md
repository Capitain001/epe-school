# Grade (grade)

Service du modèle `Grade` (notes saisies avec `status` et `score` nullable) — norme : `skills/service-module-pattern/SKILL.md`.

## Règles propres au service
- Contrainte SQL (`50_evaluation.sql`) : `status = 'GRADED' ⇔ score IS NOT NULL`.
- Vérifie dans la MÊME transaction : évaluation non verrouillée (`isLocked = false`), `0 <= score <= maxScore`, et inscription appartenant à la classe de l'évaluation.
- `policy.ts` : `validateGradeEntry`, `computeSubjectAverage`, `computeWeightedAverage` (moyennes calculées à la volée, jamais stockées).
