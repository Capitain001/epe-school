-- =============================================================================
-- 90_document.sql — Contraintes des pièces jointes (T2a, D3)
-- 80 est pris par le journal de synchro (T1a). Rejouable : DROP IF EXISTS + ADD.
-- =============================================================================

ALTER TABLE "public"."Document" DROP CONSTRAINT IF EXISTS "Document_sizeBytes_check";
ALTER TABLE "public"."Document"
  ADD CONSTRAINT "Document_sizeBytes_check" CHECK ("sizeBytes" BETWEEN 1 AND 10485760);

ALTER TABLE "public"."Document" DROP CONSTRAINT IF EXISTS "Document_contentSha256_check";
ALTER TABLE "public"."Document"
  ADD CONSTRAINT "Document_contentSha256_check" CHECK ("contentSha256" ~ '^[0-9a-f]{64}$');
