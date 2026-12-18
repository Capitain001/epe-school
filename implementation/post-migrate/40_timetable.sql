-- =============================================================================
-- 40_timetable.sql — Grille horaire, exceptions de créneau, justifications
--
-- Garanti EN BASE :
--   · TimePeriod : heures au format HH:MM, début < fin, et deux périodes d'une
--     même école ne se chevauchent pas.
--   · SlotException : un remplacement a un remplaçant ; un déplacement a une
--     nouvelle salle ou une nouvelle période.
--   · AbsenceJustification : dates ordonnées ; une demande PENDING n'a ni
--     relecteur ni date de relecture, une demande traitée a les deux.
--
-- Non garanti ici (applicatif) : conflits classe / enseignant / salle des
-- TimetableSlot (groupes LV2 légitimes → pas d'unicité en base).
--
-- Dépendances : 00_extensions (btree_gist).
-- =============================================================================

-- ─── TimePeriod ──────────────────────────────────────────────────────────────

ALTER TABLE "public"."TimePeriod" DROP CONSTRAINT IF EXISTS "check_time_period_format";
ALTER TABLE "public"."TimePeriod" ADD CONSTRAINT "check_time_period_format"
  CHECK (
        "startTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    AND "endTime"   ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
  );

-- Format zéro-complété garanti par le CHECK précédent : la comparaison de
-- texte est donc l'ordre chronologique.
ALTER TABLE "public"."TimePeriod" DROP CONSTRAINT IF EXISTS "check_time_period_order";
ALTER TABLE "public"."TimePeriod" ADD CONSTRAINT "check_time_period_order"
  CHECK ("startTime" < "endTime");

-- Pas de chevauchement entre périodes d'une même école. Intervalle en minutes,
-- semi-ouvert : 07:30–08:25 et 08:25–09:20 sont contiguës, pas chevauchantes.
ALTER TABLE "public"."TimePeriod" DROP CONSTRAINT IF EXISTS no_time_period_overlap;
ALTER TABLE "public"."TimePeriod" ADD CONSTRAINT no_time_period_overlap
EXCLUDE USING gist (
  "schoolId" WITH =,
  int4range(
    substr("startTime", 1, 2)::int * 60 + substr("startTime", 4, 2)::int,
    substr("endTime",   1, 2)::int * 60 + substr("endTime",   4, 2)::int,
    '[)'
  ) WITH &&
);

-- ─── SlotException ───────────────────────────────────────────────────────────

ALTER TABLE "public"."SlotException" DROP CONSTRAINT IF EXISTS "check_slot_exception_substitute";
ALTER TABLE "public"."SlotException" ADD CONSTRAINT "check_slot_exception_substitute"
  CHECK ("kind" <> 'SUBSTITUTED' OR "substituteTeacherId" IS NOT NULL);

ALTER TABLE "public"."SlotException" DROP CONSTRAINT IF EXISTS "check_slot_exception_moved";
ALTER TABLE "public"."SlotException" ADD CONSTRAINT "check_slot_exception_moved"
  CHECK ("kind" <> 'MOVED' OR "roomId" IS NOT NULL OR "periodId" IS NOT NULL);

-- ─── AbsenceJustification ────────────────────────────────────────────────────

ALTER TABLE "public"."AbsenceJustification" DROP CONSTRAINT IF EXISTS "check_justification_date_order";
ALTER TABLE "public"."AbsenceJustification" ADD CONSTRAINT "check_justification_date_order"
  CHECK ("fromDate" <= "toDate");

ALTER TABLE "public"."AbsenceJustification" DROP CONSTRAINT IF EXISTS "check_justification_review_state";
ALTER TABLE "public"."AbsenceJustification" ADD CONSTRAINT "check_justification_review_state"
  CHECK (
    ("status" = 'PENDING') = ("reviewedById" IS NULL AND "reviewedAt" IS NULL)
  );
