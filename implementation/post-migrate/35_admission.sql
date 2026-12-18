-- =============================================================================
-- 35_admission.sql — Admissions (Applicant)
--
-- Garanti EN BASE :
--   · Un candidat lié à un élève (studentId) est forcément ADMITTED : on ne
--     peut pas rattacher un dossier refusé / retiré / en attente à un élève.
--
-- Dépendances : migration Prisma des modèles Phase 3.
-- =============================================================================

ALTER TABLE "public"."Applicant" DROP CONSTRAINT IF EXISTS "check_applicant_student_implies_admitted";
ALTER TABLE "public"."Applicant" ADD CONSTRAINT "check_applicant_student_implies_admitted"
  CHECK ("studentId" IS NULL OR "status" = 'ADMITTED');
