# Service `expense`

## Responsabilité
Gestion des dépenses de l'école (`Expense`) et de leur cycle d'approbation/règlement, plus point d'entrée de la synthèse de trésorerie (`getTreasurySummaryAction`).

## Machine à états (`policy.ts`)
- `PENDING → APPROVED | REJECTED`
- `APPROVED → PAID`
- Aucune autre transition autorisée.
- Séparation des tâches : `recordedById !== approverId` obligatoire pour `approve` et `reject`.
- `REJECTED` exige un motif (consigné dans `AuditLog.details`).
- `PAID` consigne `paymentMethod`, `paidAt`, `notes` dans `AuditLog.details` (zéro migration de schéma).
- Soft delete refusé si `status === 'PAID'`.

## Permissions
- `EXPENSE / READ` : liste + synthèse trésorerie.
- `EXPENSE / CREATE` : création (`PENDING`).
- `EXPENSE / APPROVE` : approbation / rejet.
- `EXPENSE / UPDATE` : marquer `PAID`.
- `EXPENSE / DELETE` : soft delete (hors `PAID`).
