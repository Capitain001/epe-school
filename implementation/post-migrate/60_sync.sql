-- =============================================================================
-- 60_sync.sql — Plages de numéros hors ligne
--
-- Garanti EN BASE :
--   · Deux plages d'une même école et d'une même séquence (RECEIPT, MATRICULE)
--     ne se chevauchent JAMAIS : deux appareils hors ligne ne peuvent pas
--     émettre le même numéro de reçu ou de matricule.
--   · Plage cohérente : 1 <= fromValue <= toValue, et nextValue dans
--     [fromValue, toValue + 1] (toValue + 1 = plage épuisée).
--
-- Dépendances : 00_extensions (btree_gist).
-- =============================================================================

ALTER TABLE "public"."NumberRange" DROP CONSTRAINT IF EXISTS "check_number_range_bounds";
ALTER TABLE "public"."NumberRange" ADD CONSTRAINT "check_number_range_bounds"
  CHECK (
        "fromValue" >= 1
    AND "toValue" >= "fromValue"
    AND "nextValue" >= "fromValue"
    AND "nextValue" <= "toValue" + 1
  );

-- btree_gist gère nativement l'égalité sur enum : pas de cast (enum::text est
-- STABLE, refusé dans une expression d'index).
ALTER TABLE "public"."NumberRange" DROP CONSTRAINT IF EXISTS no_number_range_overlap;
ALTER TABLE "public"."NumberRange" ADD CONSTRAINT no_number_range_overlap
EXCLUDE USING gist (
  "schoolId" WITH =,
  "sequence" WITH =,
  int4range("fromValue", "toValue", '[]') WITH &&
);
