# SyncReceipt (sync-receipt)

Service du modèle `SyncReceipt` (journal d'idempotence des écritures hors ligne par `(schoolId, deviceId, clientMutationId)`) — norme : `skills/service-module-pattern/SKILL.md`.
- Intégré dans `POST /api/sync/attendance` pour éviter tout double traitement en cas de timeout / rejeu.
- Purge R4 après 90 jours via `purgeOldSyncReceipts`.
