# PaymentTransaction (payment-transaction)

Service du modèle `PaymentTransaction` (transactions Mobile Money brutes, idempotence `providerRef`, rapprochement manuel) — norme : `skills/service-module-pattern/SKILL.md`.
- `recordPaymentTransaction` : idempotent sur `(schoolId, provider, providerRef)`.
- `modules/finance/reconcileTransaction.ts` : crée `Payment` + `PaymentAllocation` et passe la transaction à `MATCHED` en 1 transaction + audit.
