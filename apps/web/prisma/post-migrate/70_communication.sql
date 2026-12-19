-- =============================================================================
-- 70_communication.sql — Annonces, vie scolaire
--
-- Garanti EN BASE :
--   · Announcement : audience CLASSROOM ⇔ classroomId renseigné.
--   · DisciplineSanction : endDate >= startDate quand les deux existent.
-- =============================================================================

ALTER TABLE "public"."Announcement" DROP CONSTRAINT IF EXISTS "check_announcement_audience_classroom";
ALTER TABLE "public"."Announcement" ADD CONSTRAINT "check_announcement_audience_classroom"
  CHECK (("audience" = 'CLASSROOM') = ("classroomId" IS NOT NULL));

ALTER TABLE "public"."DisciplineSanction" DROP CONSTRAINT IF EXISTS "check_sanction_date_order";
ALTER TABLE "public"."DisciplineSanction" ADD CONSTRAINT "check_sanction_date_order"
  CHECK ("startDate" IS NULL OR "endDate" IS NULL OR "startDate" <= "endDate");
