-- Séparation auth / personne.
--   public."User"   = la PERSONNE (identité métier), créée en premier.
--   auth."AuthUser" = compte de connexion, extension 1-1 optionnelle : sa clé
--                     primaire EST la clé étrangère vers "User"."id".
--   auth.{Session, Account, Verification} = propriété exclusive de Better Auth.
-- Les données existantes sont conservées : chaque ancien "User" devient une
-- personne + un compte, chaque élève sans personne reçoit la sienne.

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "auth";

-- 1. Les anciens "User" avaient tous un compte : on recopie la partie connexion.
CREATE TABLE "auth"."AuthUser" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "phoneNumber" TEXT,
    "phoneNumberVerified" BOOLEAN NOT NULL DEFAULT false,
    "name" TEXT NOT NULL,
    "image" TEXT,
    "status" "public"."UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AuthUser_pkey" PRIMARY KEY ("id")
);

INSERT INTO "auth"."AuthUser"
  ("id", "email", "emailVerified", "phoneNumber", "phoneNumberVerified", "name", "image", "status", "mustChangePassword", "createdAt", "updatedAt")
SELECT
  "id", "email", "emailVerified", "phoneNumber", "phoneNumberVerified",
  COALESCE(NULLIF(btrim("name"), ''), NULLIF(btrim(concat_ws(' ', "firstName", "lastName")), ''), "email"),
  "image", "status", "mustChangePassword", "createdAt", "updatedAt"
FROM "public"."User";

-- 2. Identité de la personne : naissance + complétion des anciens profils partiels.
ALTER TABLE "public"."User" ADD COLUMN "birthPlace" TEXT;

--    Élève avec compte : sa personne existe déjà, le dossier fait foi pour l'identité.
UPDATE "public"."User" AS u
SET "firstName" = s."firstName",
    "lastName" = s."lastName",
    "sex" = COALESCE(u."sex", s."sex"),
    "dateOfBirth" = COALESCE(u."dateOfBirth", s."dateOfBirth"),
    "birthPlace" = s."birthPlace"
FROM "public"."Student" AS s
WHERE s."userId" = u."id";

--    Une personne a un prénom et un nom.
UPDATE "public"."User"
SET "firstName" = COALESCE(
      NULLIF(btrim("firstName"), ''),
      NULLIF(split_part(btrim("name"), ' ', 1), ''),
      split_part("email", '@', 1)
    ),
    "lastName" = COALESCE(
      NULLIF(btrim("lastName"), ''),
      NULLIF(btrim(substr(btrim("name"), length(split_part(btrim("name"), ' ', 1)) + 1)), ''),
      ''
    );

-- 3. Colonnes de connexion retirées de la personne (leurs index tombent avec).
ALTER TABLE "public"."User"
  DROP COLUMN "email",
  DROP COLUMN "name",
  DROP COLUMN "phoneNumber",
  DROP COLUMN "phoneNumberVerified",
  DROP COLUMN "image",
  DROP COLUMN "emailVerified",
  DROP COLUMN "status",
  DROP COLUMN "mustChangePassword",
  ALTER COLUMN "firstName" SET NOT NULL,
  ALTER COLUMN "lastName" SET NOT NULL;

-- 4. Student : plus d'identité propre, une personne obligatoire.
--    Élève sans compte : une personne neuve par dossier.
ALTER TABLE "public"."Student" ADD COLUMN "newUserId" UUID;
UPDATE "public"."Student" SET "newUserId" = gen_random_uuid() WHERE "userId" IS NULL;

INSERT INTO "public"."User" ("id", "firstName", "lastName", "sex", "dateOfBirth", "birthPlace", "createdAt", "updatedAt")
SELECT "newUserId", "firstName", "lastName", "sex", "dateOfBirth", "birthPlace", "createdAt", "updatedAt"
FROM "public"."Student"
WHERE "newUserId" IS NOT NULL;

UPDATE "public"."Student" SET "userId" = "newUserId" WHERE "newUserId" IS NOT NULL;

ALTER TABLE "public"."Student" DROP CONSTRAINT "Student_userId_fkey";
DROP INDEX "public"."Student_userId_idx";
ALTER TABLE "public"."Student"
  DROP COLUMN "newUserId",
  DROP COLUMN "firstName",
  DROP COLUMN "lastName",
  DROP COLUMN "sex",
  DROP COLUMN "dateOfBirth",
  DROP COLUMN "birthPlace",
  ALTER COLUMN "userId" SET NOT NULL;

-- 5. Super-administrateurs : de l'email vers la personne (ceux sans personne connue disparaissent).
ALTER TABLE "public"."SuperAdmin" ADD COLUMN "userId" UUID;
UPDATE "public"."SuperAdmin" AS sa
SET "userId" = a."id"
FROM "auth"."AuthUser" AS a
WHERE lower(a."email") = lower(sa."email");
DELETE FROM "public"."SuperAdmin" WHERE "userId" IS NULL;
DROP INDEX "public"."SuperAdmin_email_key";
ALTER TABLE "public"."SuperAdmin" DROP COLUMN "email", ALTER COLUMN "userId" SET NOT NULL;

-- 6. Invitation : personne existante à laquelle rattacher le compte.
ALTER TABLE "public"."Invitation" ADD COLUMN "userId" UUID;

-- 7. Session, Account, Verification passent dans le schéma auth (données conservées).
ALTER TABLE "public"."Session" DROP CONSTRAINT "Session_userId_fkey";
ALTER TABLE "public"."Account" DROP CONSTRAINT "Account_userId_fkey";
ALTER TABLE "public"."Session" SET SCHEMA "auth";
ALTER TABLE "public"."Account" SET SCHEMA "auth";
ALTER TABLE "public"."Verification" SET SCHEMA "auth";
ALTER TABLE "auth"."Account" DROP COLUMN "issuer";

-- 8. Le nom du compte est la projection du profil (sens unique profil → auth).
UPDATE "auth"."AuthUser" AS a
SET "name" = btrim(concat_ws(' ', u."firstName", u."lastName"))
FROM "public"."User" AS u
WHERE u."id" = a."id" AND btrim(concat_ws(' ', u."firstName", u."lastName")) <> '';

-- CreateIndex
CREATE UNIQUE INDEX "AuthUser_email_key" ON "auth"."AuthUser"("email");
CREATE UNIQUE INDEX "AuthUser_phoneNumber_key" ON "auth"."AuthUser"("phoneNumber");
CREATE UNIQUE INDEX "Account_providerId_accountId_key" ON "auth"."Account"("providerId", "accountId");
CREATE UNIQUE INDEX "SuperAdmin_userId_key" ON "public"."SuperAdmin"("userId");
CREATE UNIQUE INDEX "Student_userId_schoolId_key" ON "public"."Student"("userId", "schoolId");
CREATE INDEX "Invitation_userId_idx" ON "public"."Invitation"("userId");

-- AddForeignKey
ALTER TABLE "auth"."AuthUser" ADD CONSTRAINT "AuthUser_id_fkey" FOREIGN KEY ("id") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "auth"."Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "auth"."AuthUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "auth"."Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "auth"."AuthUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "public"."SuperAdmin" ADD CONSTRAINT "SuperAdmin_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "public"."Student" ADD CONSTRAINT "Student_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."Invitation" ADD CONSTRAINT "Invitation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
