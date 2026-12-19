-- =============================================================================
-- 50_evaluation.sql — Notes, échelles, bulletins figés
--
-- Garanti EN BASE :
--   · Grade : une note existe ⇔ le statut est GRADED (ABSENT / EXCUSED /
--     NOT_GRADED n'ont pas de score), et un score est positif.
--   · GradingScale : au plus une échelle par cycle, et une seule échelle par
--     défaut (cycleId NULL) par école ; barème > 0, seuil dans [0, barème],
--     mentions = tableau JSON.
--   · ReportCard : au plus UN bulletin PUBLISHED par (inscription × période) —
--     la période NULL (bulletin annuel) incluse — ; numéros de version uniques
--     aussi pour le bulletin annuel ; un bulletin publié/révoqué porte ses
--     dates ; le SNAPSHOT (data, identité, version) d'un bulletin sorti de
--     DRAFT est immuable.
--
-- Non garanti ici (applicatif) : score <= Evaluation.maxScore (transaction qui
-- lit aussi le verrou isLocked), publication conditionnée à la clôture du
-- ClassCouncil.
-- =============================================================================

-- ─── Grade ───────────────────────────────────────────────────────────────────

ALTER TABLE "public"."Grade" DROP CONSTRAINT IF EXISTS "check_grade_score_matches_status";
ALTER TABLE "public"."Grade" ADD CONSTRAINT "check_grade_score_matches_status"
  CHECK (("status" = 'GRADED') = ("score" IS NOT NULL));

ALTER TABLE "public"."Grade" DROP CONSTRAINT IF EXISTS "check_grade_score_positive";
ALTER TABLE "public"."Grade" ADD CONSTRAINT "check_grade_score_positive"
  CHECK ("score" IS NULL OR "score" >= 0);

-- ─── GradingScale ────────────────────────────────────────────────────────────

CREATE UNIQUE INDEX IF NOT EXISTS grading_scale_one_per_cycle_idx
  ON "public"."GradingScale" ("schoolId", "cycleId")
  WHERE "cycleId" IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS grading_scale_one_default_per_school_idx
  ON "public"."GradingScale" ("schoolId")
  WHERE "cycleId" IS NULL;

ALTER TABLE "public"."GradingScale" DROP CONSTRAINT IF EXISTS "check_grading_scale_bounds";
ALTER TABLE "public"."GradingScale" ADD CONSTRAINT "check_grading_scale_bounds"
  CHECK ("maxScore" > 0 AND "passMark" >= 0 AND "passMark" <= "maxScore");

ALTER TABLE "public"."GradingScale" DROP CONSTRAINT IF EXISTS "check_grading_scale_honors_array";
ALTER TABLE "public"."GradingScale" ADD CONSTRAINT "check_grading_scale_honors_array"
  CHECK (jsonb_typeof("honors") = 'array');

-- ─── ReportCard ──────────────────────────────────────────────────────────────

-- Bulletin d'une période : un seul PUBLISHED à la fois (révoquer avant de ré-émettre).
CREATE UNIQUE INDEX IF NOT EXISTS report_card_one_published_per_term_idx
  ON "public"."ReportCard" ("enrollmentId", "termId")
  WHERE "status" = 'PUBLISHED' AND "termId" IS NOT NULL;

-- Bulletin annuel (termId NULL) : mêmes règles, que le @@unique Prisma ne couvre
-- pas (NULL distincts en Postgres).
CREATE UNIQUE INDEX IF NOT EXISTS report_card_one_published_annual_idx
  ON "public"."ReportCard" ("enrollmentId")
  WHERE "status" = 'PUBLISHED' AND "termId" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS report_card_annual_version_idx
  ON "public"."ReportCard" ("enrollmentId", "version")
  WHERE "termId" IS NULL;

ALTER TABLE "public"."ReportCard" DROP CONSTRAINT IF EXISTS "check_report_card_dates";
ALTER TABLE "public"."ReportCard" ADD CONSTRAINT "check_report_card_dates"
  CHECK (
        ("status" <> 'PUBLISHED' OR "publishedAt" IS NOT NULL)
    AND ("status" <> 'REVOKED'   OR ("publishedAt" IS NOT NULL AND "revokedAt" IS NOT NULL))
  );

-- Snapshot figé : une fois sorti de DRAFT, le contenu ne bouge plus. Seuls le
-- statut (PUBLISHED → REVOKED), les champs de révocation et le chemin du PDF
-- (généré après coup) peuvent changer.
CREATE OR REPLACE FUNCTION forbid_report_card_snapshot_update()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD."status" <> 'DRAFT' AND (
       NEW."data"         IS DISTINCT FROM OLD."data"
    OR NEW."enrollmentId" IS DISTINCT FROM OLD."enrollmentId"
    OR NEW."termId"       IS DISTINCT FROM OLD."termId"
    OR NEW."version"      IS DISTINCT FROM OLD."version"
  ) THEN
    RAISE EXCEPTION 'Le bulletin % est figé (statut %) : révoquer puis ré-émettre une nouvelle version',
      OLD.id, OLD."status"
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_forbid_report_card_snapshot_update ON "public"."ReportCard";
CREATE TRIGGER trigger_forbid_report_card_snapshot_update
BEFORE UPDATE ON "public"."ReportCard"
FOR EACH ROW EXECUTE FUNCTION forbid_report_card_snapshot_update();
