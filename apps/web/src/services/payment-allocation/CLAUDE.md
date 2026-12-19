# PaymentAllocation (payment-allocation)

Service du modèle `PaymentAllocation` (imputations d'un paiement sur un ou plusieurs frais/échéances, report de crédit D3) — norme : `skills/service-module-pattern/SKILL.md`.
- Jamais supprimé : l'annulation du paiement neutralise les imputations dans le calcul du solde.
- `transferPaymentAllocationAction` (D3) déplace une imputation vers un autre `StudentFee` avec audit, sans modifier le `Payment`.
