# DiscountPolicy (discount-policy)

Service du modèle `DiscountPolicy` (politiques de remise nommées : bourse, fratrie…) — norme : `skills/service-module-pattern/SKILL.md`.
- Soft delete (`deletedAt`), contrainte SQL `55_finance.sql` : `PERCENT` ∈ [0, 100], `FIXED` ≥ 0.
- `policy.ts` : `validateDiscountPolicy`, `computeEffectiveDiscount`.
