-- =============================================================================
-- 95_replication_journal.sql — Extension du journal pour T1d-suite (Lot 2)
--
-- Complète 80_sync_journal.sql (12 entités T1a) et 92_document_sync.sql (Document)
-- avec les 7 entités parentes manquantes du graphe FK :
--   · Hard-delete : Cycle, GradeLevel, Series, Room.
--   · Soft-delete : Teacher, Student.
--   · Globale (sans schoolId) : User, journalisée par école via
--     UserSchool ∪ Student ∪ Teacher (et propagation à la création de ces liens
--     ainsi que Attendance.recordedById / Document.uploadedById).
--
-- Contrainte : ReplicationCursor.tier ∈ [0, 5] (0 = global, 1..5 = niveau).
-- Rejouable : DROP IF EXISTS + CREATE / ADD.
-- =============================================================================

ALTER TABLE "public"."ReplicationCursor" DROP CONSTRAINT IF EXISTS "ReplicationCursor_tier_check";
ALTER TABLE "public"."ReplicationCursor"
  ADD CONSTRAINT "ReplicationCursor_tier_check" CHECK ("tier" BETWEEN 0 AND 5);

-- Un seul hub ACTIVE par école (D16) et format hexadécimal strict des clés Ed25519.
CREATE UNIQUE INDEX IF NOT EXISTS hub_enrollment_one_active_per_school_idx
  ON "public"."HubEnrollment" ("schoolId")
  WHERE "status" = 'ACTIVE';

ALTER TABLE "public"."HubEnrollment" DROP CONSTRAINT IF EXISTS "HubEnrollment_publicKeyHex_check";
ALTER TABLE "public"."HubEnrollment"
  ADD CONSTRAINT "HubEnrollment_publicKeyHex_check" CHECK ("publicKeyHex" ~ '^[0-9a-fA-F]{64}$');

ALTER TABLE "public"."HubEnrollment" DROP CONSTRAINT IF EXISTS "HubEnrollment_fingerprint_check";
ALTER TABLE "public"."HubEnrollment"
  ADD CONSTRAINT "HubEnrollment_fingerprint_check" CHECK ("fingerprint" ~ '^[0-9a-fA-F]{64}$');

-- ─── Fonctions de propagation vers `User` ────────────────────────────────────

CREATE OR REPLACE FUNCTION "public"."sync_journal_touch_user_by_userid"()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM "public"."sync_touch"('User', NEW."schoolId", NEW."userId", 'UPSERT');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION "public"."sync_journal_touch_user_by_recorder"()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM "public"."sync_touch"('User', NEW."schoolId", NEW."recordedById", 'UPSERT');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION "public"."sync_journal_touch_user_by_uploader"()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW."uploadedById" IS NOT NULL THEN
    PERFORM "public"."sync_touch"('User', NEW."schoolId", NEW."uploadedById", 'UPSERT');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Modification du profil `User` (liste blanche uniquement : `settings` ignoré)
-- → propage vers chaque école liée via UserSchool ∪ Student ∪ Teacher.
CREATE OR REPLACE FUNCTION "public"."sync_journal_user_profile_update"()
RETURNS TRIGGER AS $$
DECLARE
  v_school record;
  v_op text;
BEGIN
  IF NEW."firstName" IS NOT DISTINCT FROM OLD."firstName"
     AND NEW."lastName" IS NOT DISTINCT FROM OLD."lastName"
     AND NEW."sex" IS NOT DISTINCT FROM OLD."sex"
     AND NEW."dateOfBirth" IS NOT DISTINCT FROM OLD."dateOfBirth"
     AND NEW."birthPlace" IS NOT DISTINCT FROM OLD."birthPlace"
     AND NEW."nationality" IS NOT DISTINCT FROM OLD."nationality"
     AND NEW."avatarUrl" IS NOT DISTINCT FROM OLD."avatarUrl"
     AND NEW."deletedAt" IS NOT DISTINCT FROM OLD."deletedAt" THEN
    RETURN NEW;
  END IF;

  v_op := CASE WHEN NEW."deletedAt" IS NOT NULL THEN 'DELETE' ELSE 'UPSERT' END;

  FOR v_school IN
    SELECT DISTINCT s."schoolId"
    FROM (
      SELECT "schoolId" FROM "public"."UserSchool" WHERE "userId" = NEW."id"
      UNION
      SELECT "schoolId" FROM "public"."Student" WHERE "userId" = NEW."id"
      UNION
      SELECT "schoolId" FROM "public"."Teacher" WHERE "userId" = NEW."id"
    ) AS s
  LOOP
    PERFORM "public"."sync_touch"('User', v_school."schoolId", NEW."id", v_op);
  END LOOP;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ─── Déclencheurs sur les 6 entités scopées école ajoutées en T1d-suite ──────

-- 1. Cycle (hard)
DROP TRIGGER IF EXISTS trg_sync_cycle ON "public"."Cycle";
CREATE TRIGGER trg_sync_cycle
AFTER INSERT OR UPDATE OR DELETE ON "public"."Cycle"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_hard_trigger"('Cycle');

-- 2. GradeLevel (hard)
DROP TRIGGER IF EXISTS trg_sync_grade_level ON "public"."GradeLevel";
CREATE TRIGGER trg_sync_grade_level
AFTER INSERT OR UPDATE OR DELETE ON "public"."GradeLevel"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_hard_trigger"('GradeLevel');

-- 3. Series (hard)
DROP TRIGGER IF EXISTS trg_sync_series ON "public"."Series";
CREATE TRIGGER trg_sync_series
AFTER INSERT OR UPDATE OR DELETE ON "public"."Series"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_hard_trigger"('Series');

-- 4. Room (hard)
DROP TRIGGER IF EXISTS trg_sync_room ON "public"."Room";
CREATE TRIGGER trg_sync_room
AFTER INSERT OR UPDATE OR DELETE ON "public"."Room"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_hard_trigger"('Room');

-- 5. Teacher (soft delete + propagation User)
DROP TRIGGER IF EXISTS trg_sync_teacher ON "public"."Teacher";
CREATE TRIGGER trg_sync_teacher
AFTER INSERT OR UPDATE OR DELETE ON "public"."Teacher"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_soft_trigger"('Teacher');

DROP TRIGGER IF EXISTS trg_sync_0_teacher_to_user ON "public"."Teacher";
CREATE TRIGGER trg_sync_0_teacher_to_user
AFTER INSERT OR UPDATE OF "userId", "schoolId" ON "public"."Teacher"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_touch_user_by_userid"();

-- 6. Student (soft delete + propagation User)
DROP TRIGGER IF EXISTS trg_sync_student ON "public"."Student";
CREATE TRIGGER trg_sync_student
AFTER INSERT OR UPDATE OR DELETE ON "public"."Student"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_soft_trigger"('Student');

DROP TRIGGER IF EXISTS trg_sync_0_student_to_user ON "public"."Student";
CREATE TRIGGER trg_sync_0_student_to_user
AFTER INSERT OR UPDATE OF "userId", "schoolId" ON "public"."Student"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_touch_user_by_userid"();

-- ─── Déclencheurs de propagation `User` (sans jamais journaliser UserSchool) ─

DROP TRIGGER IF EXISTS trg_sync_0_user_school_to_user ON "public"."UserSchool";
CREATE TRIGGER trg_sync_0_user_school_to_user
AFTER INSERT OR UPDATE OF "userId", "schoolId" ON "public"."UserSchool"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_touch_user_by_userid"();

DROP TRIGGER IF EXISTS trg_sync_0_attendance_to_user ON "public"."Attendance";
CREATE TRIGGER trg_sync_0_attendance_to_user
AFTER INSERT OR UPDATE OF "recordedById" ON "public"."Attendance"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_touch_user_by_recorder"();

DROP TRIGGER IF EXISTS trg_sync_0_document_to_user ON "public"."Document";
CREATE TRIGGER trg_sync_0_document_to_user
AFTER INSERT OR UPDATE OF "uploadedById" ON "public"."Document"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_touch_user_by_uploader"();

DROP TRIGGER IF EXISTS trg_sync_user_profile ON "public"."User";
CREATE TRIGGER trg_sync_user_profile
AFTER UPDATE OF "firstName", "lastName", "sex", "dateOfBirth", "birthPlace", "nationality", "avatarUrl", "deletedAt"
ON "public"."User"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_user_profile_update"();
