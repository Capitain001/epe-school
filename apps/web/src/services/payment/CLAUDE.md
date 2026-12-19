# Payment (payment)

Service du modèle `Payment` (encaissements, reçus numérotés par école, annulation logique D2) — norme : `skills/service-module-pattern/SKILL.md`.
- `modules/finance/recordPayment.ts` crée `Payment` + `PaymentAllocation[]` en une transaction (respecte `ctrg_payment_fully_allocated` au COMMIT).
- Jamais de suppression : `cancelPaymentAction` exige `cancelReason` + audit.
