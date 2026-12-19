# Evaluation (evaluation)

Service du modèle `Evaluation` (interrogations, devoirs, compositions, examens blancs) — norme : `skills/service-module-pattern/SKILL.md`.

## Règles propres au service
- Soft delete (`deletedAt`), refus de modification ou suppression si `isLocked = true`.
- Verrouillage / déverrouillage (`lockEvaluationAction` / `unlockEvaluationAction`) : permission `GRADE`/`APPROVE` + audit.
- `findEvaluationForGrading(tx, ...)` permet à `grade` de vérifier `isLocked` et `maxScore` dans la même transaction.
