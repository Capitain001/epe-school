-- =============================================================================
-- 92_document_sync.sql — Pièces jointes dans le journal de synchro et copie cloud (T2b)
-- (90 = contraintes Document de T2a). Rejouable : DROP IF EXISTS + CREATE.
--
-- D14 : `Document` entre dans le journal (soft delete = tombstone) pour la réplication hub → cloud.
--       `/api/sync/pull` (apps/teacher) ne le sert jamais : filtre par entités dans pullSyncChanges.
-- =============================================================================

DROP TRIGGER IF EXISTS trg_sync_document ON "public"."Document";
CREATE TRIGGER trg_sync_document
AFTER INSERT OR UPDATE OR DELETE ON "public"."Document"
FOR EACH ROW EXECUTE FUNCTION "public"."sync_journal_soft_trigger"('Document');

ALTER TABLE "public"."DocumentFileReplication" DROP CONSTRAINT IF EXISTS "DocumentFileReplication_contentSha256_check";
ALTER TABLE "public"."DocumentFileReplication"
  ADD CONSTRAINT "DocumentFileReplication_contentSha256_check" CHECK ("contentSha256" ~ '^[0-9a-f]{64}$');

ALTER TABLE "public"."DocumentFileReplication" DROP CONSTRAINT IF EXISTS "DocumentFileReplication_failures_check";
ALTER TABLE "public"."DocumentFileReplication"
  ADD CONSTRAINT "DocumentFileReplication_failures_check" CHECK ("failures" >= 0);
