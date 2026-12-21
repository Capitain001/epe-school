-- =============================================================================
-- 80_sync_journal.sql — Journal de synchronisation incrémental (T1a)
--
-- D1 : Une ligne par (schoolId, entity, entityId) dans SyncChange.
-- D2 : Compteur par école (SyncCursor) incrémenté sous verrou de ligne dans la
--      transaction d'écriture — garantit l'ordre de visibilité des seq.
-- D3 : Déclencheurs AFTER INSERT OR UPDATE OR DELETE sur les 12 entités D4 :
--      · Sans deletedAt : TimePeriod, ClassSubject, Subject, AcademicYear, Term,
--        ClassCouncil, Grade, Attendance.
--      · Avec deletedAt : TimetableSlot, Enrollment, Classroom, Evaluation.
-- D4a : Propagation Student (matricule, deletedAt) et User (firstName, lastName,
--       avatarUrl) → sync_touch('Enrollment', ...).
-- =============================================================================

CREATE OR REPLACE FUNCTION "public"."sync_next_seq"(p_school_id uuid)
RETURNS bigint AS $$
DECLARE
  v_seq bigint;
BEGIN
  INSERT INTO "public"."SyncCursor" ("schoolId", "lastSeq")
  VALUES (p_school_id, 1)
  ON CONFLICT ("schoolId")
  DO UPDATE SET "lastSeq" = "public"."SyncCursor"."lastSeq" + 1
  RETURNING "lastSeq" INTO v_seq;
  RETURN v_seq;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION "public"."sync_touch"(
  p_entity text,
  p_school_id uuid,
  p_entity_id uuid,
  p_op text
)
RETURNS void AS $$
DECLARE
  v_seq bigint;
BEGIN
  -- T1d-suite §3.2 : côté cloud, la transaction de réplication pose `SET LOCAL epe.skip_sync_journal = 'on'`
  -- afin de ne jamais ré-alimenter SyncChange / SyncCursor lors d'un upsert répliqué.
  IF current_setting('epe.skip_sync_journal', true) = 'on' THEN
    RETURN;
  END IF;

  v_seq := "public"."sync_next_seq"(p_school_id);
  INSERT INTO "public"."SyncChange" ("schoolId", "entity", "entityId", "seq", "op", "changedAt")
  VALUES (p_school_id, p_entity, p_entity_id, v_seq, p_op::"public"."SyncChangeOp", NOW())
  ON CONFLICT ("schoolId", "entity", "entityId")
  DO UPDATE SET
    "seq" = EXCLUDED."seq",
    "op" = EXCLUDED."op",
    "changedAt" = EXCLUDED."changedAt";
END;
$$ LANGUAGE plpgsql;

-- Tables sans colonne deletedAt
CREATE OR REPLACE FUNCTION "public"."sync_journal_hard_trigger"()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM "public"."sync_touch"(TG_ARGV[0], OLD."schoolId", OLD."id", 'DELETE');
    RETURN OLD;
  END IF;
  PERFORM "public"."sync_touch"(TG_ARGV[0], NEW."schoolId", NEW."id", 'UPSERT');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Tables avec colonne deletedAt (soft delete = tombstone DELETE)
CREATE OR REPLACE FUNCTION "public"."sync_journal_soft_trigger"()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM "public"."sync_touch"(TG_ARGV[0], OLD."schoolId", OLD."id", 'DELETE');
    RETURN OLD;
  END IF;
  IF NEW."deletedAt" IS NOT NULL THEN
    PERFORM "public"."sync_touch"(TG_ARGV[0], NEW."schoolId", NEW."id", 'DELETE');
  ELSE
    PERFORM "public"."sync_touch"(TG_ARGV[0], NEW."schoolId", NEW."id", 'UPSERT');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- D4a : Propagation identité élève (Student → Enrollment actifs)
CREATE OR REPLACE FUNCTION "public"."sync_journal_student_to_enrollment"()
RETURNS TRIGGER AS $$
DECLARE
  v_enrollment record;
BEGIN
  IF NEW."matricule" IS NOT DISTINCT FROM OLD."matricule"
     AND NEW."deletedAt" IS NOT DISTINCT FROM OLD."deletedAt" THEN
    RETURN NEW;
  END IF;
  FOR v_enrollment IN
    SELECT "id", "schoolId" FROM "public"."Enrollment"
    WHERE "studentId" = NEW."id" AND "deletedAt" IS NULL
  LOOP
    PERFORM "public"."sync_touch"(
      'Enrollment',
      v_enrollment."schoolId",
      v_enrollment."id",
      CASE WHEN NEW."deletedAt" IS NOT NULL THEN 'DELETE' ELSE 'UPSERT' END
    );
  END LOOP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- D4a : Propagation identité personne (User → Enrollment actifs)
CREATE OR REPLACE FUNCTION "public"."sync_journal_user_to_enrollment"()
RETURNS TRIGGER AS $$
DECLARE
  v_enrollment record;
BEGIN
  IF NEW."firstName" IS NOT DISTINCT FROM OLD."firstName"
     AND NEW."lastName" IS NOT DISTINCT FROM OLD."lastName"
     AND NEW."avatarUrl" IS NOT DISTINCT FROM OLD."avatarUrl" THEN
    RETURN NEW;
  END IF;
  FOR v_enrollment IN
    SELECT e."id", e."schoolId"
    FROM "public"."Enrollment" e
    INNER JOIN "public"."Student" s ON s."id" = e."studentId"
    WHERE s."userId" = NEW."id" AND e."deletedAt" IS NULL
  LOOP
    PERFORM "public"."sync_touch"('Enrollment', v_enrollment."schoolId", v_enrollment."id", 'UPSERT');
  END LOOP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ─── Déclencheurs sur les 12 entités D4 ──────────────────────────────────────

-- 1. TimetableSlot (soft delete)
DROP TRIGGER IF EXISTS trg_sync_timetable_slot ON "public"."TimetableSlot";
CREATE TRIGGER trg_sync_timetable_slot
AFTER INSERT OR UPDATE OR DELETE ON "public"."TimetableSlot"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_soft_trigger"('TimetableSlot');

-- 2. TimePeriod (hard)
DROP TRIGGER IF EXISTS trg_sync_time_period ON "public"."TimePeriod";
CREATE TRIGGER trg_sync_time_period
AFTER INSERT OR UPDATE OR DELETE ON "public"."TimePeriod"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_hard_trigger"('TimePeriod');

-- 3. Enrollment (soft delete)
DROP TRIGGER IF EXISTS trg_sync_enrollment ON "public"."Enrollment";
CREATE TRIGGER trg_sync_enrollment
AFTER INSERT OR UPDATE OR DELETE ON "public"."Enrollment"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_soft_trigger"('Enrollment');

-- 4. Classroom (soft delete)
DROP TRIGGER IF EXISTS trg_sync_classroom ON "public"."Classroom";
CREATE TRIGGER trg_sync_classroom
AFTER INSERT OR UPDATE OR DELETE ON "public"."Classroom"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_soft_trigger"('Classroom');

-- 5. ClassSubject (hard)
DROP TRIGGER IF EXISTS trg_sync_class_subject ON "public"."ClassSubject";
CREATE TRIGGER trg_sync_class_subject
AFTER INSERT OR UPDATE OR DELETE ON "public"."ClassSubject"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_hard_trigger"('ClassSubject');

-- 6. Subject (hard)
DROP TRIGGER IF EXISTS trg_sync_subject ON "public"."Subject";
CREATE TRIGGER trg_sync_subject
AFTER INSERT OR UPDATE OR DELETE ON "public"."Subject"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_hard_trigger"('Subject');

-- 7. AcademicYear (hard)
DROP TRIGGER IF EXISTS trg_sync_academic_year ON "public"."AcademicYear";
CREATE TRIGGER trg_sync_academic_year
AFTER INSERT OR UPDATE OR DELETE ON "public"."AcademicYear"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_hard_trigger"('AcademicYear');

-- 8. Term (hard)
DROP TRIGGER IF EXISTS trg_sync_term ON "public"."Term";
CREATE TRIGGER trg_sync_term
AFTER INSERT OR UPDATE OR DELETE ON "public"."Term"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_hard_trigger"('Term');

-- 9. ClassCouncil (hard)
DROP TRIGGER IF EXISTS trg_sync_class_council ON "public"."ClassCouncil";
CREATE TRIGGER trg_sync_class_council
AFTER INSERT OR UPDATE OR DELETE ON "public"."ClassCouncil"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_hard_trigger"('ClassCouncil');

-- 10. Evaluation (soft delete)
DROP TRIGGER IF EXISTS trg_sync_evaluation ON "public"."Evaluation";
CREATE TRIGGER trg_sync_evaluation
AFTER INSERT OR UPDATE OR DELETE ON "public"."Evaluation"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_soft_trigger"('Evaluation');

-- 11. Grade (hard)
DROP TRIGGER IF EXISTS trg_sync_grade ON "public"."Grade";
CREATE TRIGGER trg_sync_grade
AFTER INSERT OR UPDATE OR DELETE ON "public"."Grade"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_hard_trigger"('Grade');

-- 12. Attendance (hard)
DROP TRIGGER IF EXISTS trg_sync_attendance ON "public"."Attendance";
CREATE TRIGGER trg_sync_attendance
AFTER INSERT OR UPDATE OR DELETE ON "public"."Attendance"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_hard_trigger"('Attendance');

-- ─── Déclencheurs de propagation D4a ─────────────────────────────────────────

DROP TRIGGER IF EXISTS trg_sync_student_to_enrollment ON "public"."Student";
CREATE TRIGGER trg_sync_student_to_enrollment
AFTER UPDATE OF "matricule", "deletedAt" ON "public"."Student"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_student_to_enrollment"();

DROP TRIGGER IF EXISTS trg_sync_user_to_enrollment ON "public"."User";
CREATE TRIGGER trg_sync_user_to_enrollment
AFTER UPDATE OF "firstName", "lastName", "avatarUrl" ON "public"."User"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_user_to_enrollment"();
