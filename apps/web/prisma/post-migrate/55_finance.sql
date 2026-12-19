-- =============================================================================
-- 55_finance.sql — Imputation des paiements, échéances, remises, transactions
--
-- Garanti EN BASE :
--   · Montants strictement positifs (paiement, imputation, échéance) ; remise
--     en pourcentage dans [0, 100], remise fixe >= 0.
--   · Un paiement est TOTALEMENT imputé : Σ PaymentAllocation.amount =
--     Payment.amount, vérifié à la FIN de la transaction (contrainte différée) —
--     le service insère le paiement puis ses imputations dans la même
--     transaction, dans l'ordre qu'il veut.
--   · PaymentTransaction : MATCHED ⇔ rattachée à un paiement ; RECEIVED et
--     UNMATCHED ne le sont jamais.
--
-- Non garanti ici (applicatif) : Σ échéances = amountDue - discount.
-- Volontairement NON borné : une imputation peut dépasser le solde du frais
-- (trop-perçu accepté = crédit, voir PLAN.md D3).
-- =============================================================================

ALTER TABLE "public"."Payment" DROP CONSTRAINT IF EXISTS "check_payment_amount_positive";
ALTER TABLE "public"."Payment" ADD CONSTRAINT "check_payment_amount_positive"
  CHECK ("amount" > 0);

ALTER TABLE "public"."PaymentAllocation" DROP CONSTRAINT IF EXISTS "check_payment_allocation_amount_positive";
ALTER TABLE "public"."PaymentAllocation" ADD CONSTRAINT "check_payment_allocation_amount_positive"
  CHECK ("amount" > 0);

ALTER TABLE "public"."FeeInstallment" DROP CONSTRAINT IF EXISTS "check_fee_installment_amount_positive";
ALTER TABLE "public"."FeeInstallment" ADD CONSTRAINT "check_fee_installment_amount_positive"
  CHECK ("amount" > 0);

ALTER TABLE "public"."DiscountPolicy" DROP CONSTRAINT IF EXISTS "check_discount_policy_value";
ALTER TABLE "public"."DiscountPolicy" ADD CONSTRAINT "check_discount_policy_value"
  CHECK (
    CASE "kind"
      WHEN 'PERCENT' THEN "value" >= 0 AND "value" <= 100
      ELSE "value" >= 0
    END
  );

-- ─── Σ imputations = montant du paiement (contrainte différée) ───────────────

-- Vérification d'un paiement. Trois fonctions et non une seule : PL/pgSQL
-- évalue NEW."paymentId" même dans une branche CASE non prise, ce qui échoue
-- sur la table Payment (qui n'a pas cette colonne).
CREATE OR REPLACE FUNCTION assert_payment_fully_allocated(p_payment_id uuid)
RETURNS void AS $$
DECLARE
  v_amount    numeric;
  v_allocated numeric;
BEGIN
  SELECT "amount" INTO v_amount FROM "public"."Payment" WHERE id = p_payment_id;
  -- Paiement absent (supprimé dans la transaction) : rien à vérifier.
  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT COALESCE(SUM("amount"), 0) INTO v_allocated
  FROM "public"."PaymentAllocation" WHERE "paymentId" = p_payment_id;

  IF v_allocated <> v_amount THEN
    RAISE EXCEPTION 'Paiement % : imputations (%) différentes du montant (%)',
      p_payment_id, v_allocated, v_amount
      USING ERRCODE = 'check_violation';
  END IF;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION check_payment_balanced_on_payment()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM assert_payment_fully_allocated(NEW.id);
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION check_payment_balanced_on_allocation()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    PERFORM assert_payment_fully_allocated(NEW."paymentId");
  END IF;
  IF TG_OP IN ('DELETE', 'UPDATE') AND (TG_OP = 'DELETE' OR OLD."paymentId" <> NEW."paymentId") THEN
    PERFORM assert_payment_fully_allocated(OLD."paymentId");
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS ctrg_payment_fully_allocated ON "public"."Payment";
CREATE CONSTRAINT TRIGGER ctrg_payment_fully_allocated
AFTER INSERT OR UPDATE OF "amount" ON "public"."Payment"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION check_payment_balanced_on_payment();

DROP TRIGGER IF EXISTS ctrg_allocation_balanced ON "public"."PaymentAllocation";
CREATE CONSTRAINT TRIGGER ctrg_allocation_balanced
AFTER INSERT OR UPDATE OR DELETE ON "public"."PaymentAllocation"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION check_payment_balanced_on_allocation();

-- ─── PaymentTransaction ──────────────────────────────────────────────────────

ALTER TABLE "public"."PaymentTransaction" DROP CONSTRAINT IF EXISTS "check_payment_tx_amount_positive";
ALTER TABLE "public"."PaymentTransaction" ADD CONSTRAINT "check_payment_tx_amount_positive"
  CHECK ("amount" > 0);

ALTER TABLE "public"."PaymentTransaction" DROP CONSTRAINT IF EXISTS "check_payment_tx_match_state";
ALTER TABLE "public"."PaymentTransaction" ADD CONSTRAINT "check_payment_tx_match_state"
  CHECK (
        ("status" <> 'MATCHED' OR "matchedPaymentId" IS NOT NULL)
    AND ("status" NOT IN ('RECEIVED', 'UNMATCHED') OR "matchedPaymentId" IS NULL)
  );

-- ─── CashSession : une seule session ouverte par (école, caissier) ───────────

CREATE UNIQUE INDEX IF NOT EXISTS "uq_cash_session_open_per_cashier"
  ON "public"."CashSession" ("schoolId", "cashierId")
  WHERE "closedAt" IS NULL;

-- ─── ExpenseCategory : unicité du nom par école (hors soft-deleted) ──────────

CREATE UNIQUE INDEX IF NOT EXISTS "uq_expense_category_name_active"
  ON "public"."ExpenseCategory" ("schoolId", LOWER("name"))
  WHERE "deletedAt" IS NULL;
