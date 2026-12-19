-- T2a : stockage de fichiers (Document) — contexte de développement pur, aucune donnée à migrer.

-- AlterEnum
ALTER TYPE "public"."Resource" ADD VALUE 'CLASS_COUNCIL';
ALTER TYPE "public"."Resource" ADD VALUE 'EXPENSE';
ALTER TYPE "public"."Resource" ADD VALUE 'ANNOUNCEMENT';

-- AlterEnum
ALTER TYPE "public"."PermissionResource" ADD VALUE 'DOCUMENT_MEDICAL';

-- AlterTable
ALTER TABLE "public"."Document"
  ADD COLUMN "mimeType" TEXT NOT NULL,
  ADD COLUMN "sizeBytes" INTEGER NOT NULL,
  ADD COLUMN "contentSha256" TEXT NOT NULL;
