# ImportBatch (import-batch)

Service du modèle `ImportBatch` (lots d'import Excel/CSV en deux temps : dry-run `PREVIEW` puis application atomique `APPLIED`) — norme : `skills/service-module-pattern/SKILL.md`.

## Règles propres au service
- `previewImportBatchAction` : valide chaque ligne (`modules/import/policy.ts`) et crée `ImportBatch` + `ImportRow` (`VALID` / `ERROR`) sans toucher aux tables métier.
- `applyImportBatchAction` : applique toutes les lignes `VALID` en UNE transaction (`modules/import/runImport.ts`) + audit.
- `cancelImportBatchAction` : annule un lot encore en `PREVIEW`.
- Droits : `IMPORT` (`READ` / `CREATE` / `UPDATE`).
