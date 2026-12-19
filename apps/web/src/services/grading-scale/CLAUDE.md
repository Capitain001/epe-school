# GradingScale (grading-scale)

Service du modèle `GradingScale` (barème /10 ou /20 et mentions par cycle ou par défaut école) — norme : `skills/service-module-pattern/SKILL.md`.

## Règles propres au service
- Contrainte SQL (`50_evaluation.sql`) : une échelle par cycle + une seule échelle par défaut (`cycleId IS NULL`) par école.
- `policy.ts` : `validateGradingScale` et `resolveHonor`.
