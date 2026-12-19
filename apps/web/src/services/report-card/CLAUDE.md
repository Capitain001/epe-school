# ReportCard (report-card)

Service du modèle `ReportCard` (bulletin figé en snapshot JSON versionné) — norme : `skills/service-module-pattern/SKILL.md`.

## Règles propres au service
- Contraintes SQL (`50_evaluation.sql`) : un seul bulletin `PUBLISHED` par `(enrollmentId, termId)` (annuel inclus) ; snapshot `data` immuable hors `DRAFT`.
- Publication (`modules/evaluation/publishReportCard.ts`) : exige `ClassCouncil.isClosed = true` pour un bulletin de période ; versionne le snapshot (`data.schemaVersion = 1`).
- Révocation (`revokeReportCardAction`) : passe `PUBLISHED → REVOKED` avec motif obligatoire + audit, permettant ensuite la publication d'une version `v + 1`.
