-- =============================================================================
-- 30_academic.sql — Calendrier académique (AcademicYear, Term)
--
-- Garanti EN BASE :
--   · Une année scolaire dure au plus 1 an et son nom est cohérent avec ses
--     dates (impossible d'avoir "2025-2029" ou 2026-09 → 2029-06).
--   · Deux années d'une même école ne se chevauchent pas.
--   · Une seule année courante (isCurrent) par école.
--   · Deux Term d'une même année ne se chevauchent pas, et un Term reste
--     inclus dans les dates de son année.
--
-- Convention : startDate/endDate sont INCLUSIFS (endDate = dernier jour), donc
-- daterange '[]'. Les colonnes Prisma DateTime sont des `timestamp` SANS fuseau :
-- on caste directement en ::date, sans AT TIME ZONE.
--
-- Dépendances : 00_extensions (btree_gist).
-- =============================================================================

-- ─── Colonnes dérivées ───────────────────────────────────────────────────────

ALTER TABLE "public"."AcademicYear" ADD COLUMN IF NOT EXISTS "during" daterange;
ALTER TABLE "public"."Term"         ADD COLUMN IF NOT EXISTS "during" daterange;

-- ─── Fonctions ───────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION sync_academic_year_during()
RETURNS TRIGGER AS $$
BEGIN
  NEW.during := daterange(NEW."startDate"::date, NEW."endDate"::date, '[]');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION sync_term_during()
RETURNS TRIGGER AS $$
BEGIN
  NEW.during := daterange(NEW."startDate"::date, NEW."endDate"::date, '[]');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Un Term doit rester dans les bornes de son année.
CREATE OR REPLACE FUNCTION check_term_within_academic_year()
RETURNS TRIGGER AS $$
DECLARE
  v_year_range daterange;
BEGIN
  SELECT during INTO v_year_range
  FROM "public"."AcademicYear"
  WHERE id = NEW."academicYearId";

  IF v_year_range IS NOT NULL AND NOT (NEW.during <@ v_year_range) THEN
    RAISE EXCEPTION 'Le terme "%" (%) dépasse les dates de son année scolaire (%)',
      NEW.name, NEW.during, v_year_range
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Réduire une année ne doit pas laisser des Term en dehors.
CREATE OR REPLACE FUNCTION check_academic_year_contains_terms()
RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "public"."Term" t
    WHERE t."academicYearId" = NEW.id
      AND NOT (t.during <@ NEW.during)
  ) THEN
    RAISE EXCEPTION 'Des termes de l''année "%" sortiraient de ses nouvelles dates', NEW.name
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ─── Triggers ────────────────────────────────────────────────────────────────

DROP TRIGGER IF EXISTS trigger_sync_academic_year_during ON "public"."AcademicYear";
CREATE TRIGGER trigger_sync_academic_year_during
BEFORE INSERT OR UPDATE OF "startDate", "endDate"
ON "public"."AcademicYear"
FOR EACH ROW EXECUTE FUNCTION sync_academic_year_during();

DROP TRIGGER IF EXISTS trigger_sync_term_during ON "public"."Term";
CREATE TRIGGER trigger_sync_term_during
BEFORE INSERT OR UPDATE OF "startDate", "endDate"
ON "public"."Term"
FOR EACH ROW EXECUTE FUNCTION sync_term_during();

-- Nom du trigger préfixé "zz_" : s'exécute après trigger_sync_term_during
-- (ordre alphabétique), donc NEW.during est déjà calculé.
DROP TRIGGER IF EXISTS zz_trigger_check_term_within_year ON "public"."Term";
CREATE TRIGGER zz_trigger_check_term_within_year
BEFORE INSERT OR UPDATE OF "startDate", "endDate", "academicYearId"
ON "public"."Term"
FOR EACH ROW EXECUTE FUNCTION check_term_within_academic_year();

DROP TRIGGER IF EXISTS zz_trigger_check_year_contains_terms ON "public"."AcademicYear";
CREATE TRIGGER zz_trigger_check_year_contains_terms
BEFORE UPDATE OF "startDate", "endDate"
ON "public"."AcademicYear"
FOR EACH ROW EXECUTE FUNCTION check_academic_year_contains_terms();

-- ─── Index ───────────────────────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS academic_year_during_gist_idx
  ON "public"."AcademicYear" USING GIST (during);

CREATE INDEX IF NOT EXISTS term_during_gist_idx
  ON "public"."Term" USING GIST (during);

-- Une seule année courante par école.
CREATE UNIQUE INDEX IF NOT EXISTS academic_year_one_current_per_school_idx
  ON "public"."AcademicYear" ("schoolId")
  WHERE "isCurrent" = true;

-- ─── Contraintes CHECK ───────────────────────────────────────────────────────

-- Ordre des dates (égalité autorisée : intervalle fermé).
ALTER TABLE "public"."AcademicYear" DROP CONSTRAINT IF EXISTS "check_academic_year_date_order";
ALTER TABLE "public"."AcademicYear" ADD CONSTRAINT "check_academic_year_date_order"
  CHECK ("startDate" <= "endDate");

ALTER TABLE "public"."Term" DROP CONSTRAINT IF EXISTS "check_term_date_order";
ALTER TABLE "public"."Term" ADD CONSTRAINT "check_term_date_order"
  CHECK ("startDate" <= "endDate");

-- Durée : une année scolaire dure au plus 1 an (bornes incluses).
-- Ex. 01/09/2026 → 31/08/2027 OK ; 01/09/2026 → 30/06/2029 rejeté.
ALTER TABLE "public"."AcademicYear" DROP CONSTRAINT IF EXISTS "check_academic_year_max_duration";
ALTER TABLE "public"."AcademicYear" ADD CONSTRAINT "check_academic_year_max_duration"
  CHECK ("endDate" < "startDate" + INTERVAL '1 year');

-- Cohérence nom ↔ dates, uniquement pour le format "AAAA-AAAA".
-- CASE garantit que les casts ne sont évalués que si la regex passe.
-- "2025-2029" → rejeté (2029 <> 2025 + 1). "2026-2027" exige que startDate
-- soit en 2026 et endDate en 2027.
ALTER TABLE "public"."AcademicYear" DROP CONSTRAINT IF EXISTS "check_academic_year_name_matches_dates";
ALTER TABLE "public"."AcademicYear" ADD CONSTRAINT "check_academic_year_name_matches_dates"
  CHECK (
    CASE
      WHEN "name" ~ '^[0-9]{4}-[0-9]{4}$' THEN
            substr("name", 6, 4)::int = substr("name", 1, 4)::int + 1
        AND EXTRACT(YEAR FROM "startDate")::int = substr("name", 1, 4)::int
        AND EXTRACT(YEAR FROM "endDate")::int   = substr("name", 6, 4)::int
      ELSE true
    END
  );

-- ─── Contraintes d'exclusion ─────────────────────────────────────────────────

-- Pas de chevauchement entre années d'une même école.
ALTER TABLE "public"."AcademicYear" DROP CONSTRAINT IF EXISTS no_academic_year_overlap;
ALTER TABLE "public"."AcademicYear" ADD CONSTRAINT no_academic_year_overlap
EXCLUDE USING gist ("schoolId" WITH =, during WITH &&);

-- Pas de chevauchement entre termes d'une même année.
ALTER TABLE "public"."Term" DROP CONSTRAINT IF EXISTS no_term_overlap;
ALTER TABLE "public"."Term" ADD CONSTRAINT no_term_overlap
EXCLUDE USING gist ("schoolId" WITH =, "academicYearId" WITH =, during WITH &&);