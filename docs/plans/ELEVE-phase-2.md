# Phase 2 : Inscription en lot (Lot 4)

Plan : `docs/plans/ELEVE.md` · Progression générale : `docs/plans/ELEVE-progression.md`
Statut : **En cours : Lot 4 codé et testé ; recette manuelle à passer**
Dernière mise à jour : 2026-12-21

## Objectif

Permettre d'inscrire des élèves en lot en une seule action vérifiée avant écriture (`dryRun`), depuis la liste « Sans classe » (cases à cocher + barre d'action contextuelle) ou directement en enchaînement de l'import d'amorçage (regroupé par classe quand la colonne Classe était présente), avec type de mouvement, date d'entrée modifiable, contrôle d'effectif tout-ou-rien et option de génération des frais visible dans l'aperçu.

## Fin quand

- 15 élèves inscrits sur 15 places restantes : 0 doublon, effectif respecté ; 16 demandés sur 15 places : dépassement affiché (`1 en trop`), bouton d'application désactivé.
- Tout-ou-rien en une seule transaction sous verrou de classe (`FOR UPDATE`).
- Option frais désactivée par défaut à l'amorçage ; si activée, les structures tarifaires et montants apparaissent dans l'aperçu avant création.
- Enchaînement fluide depuis l'étape 4 de l'import quand des classes étaient préparées, et sélection multiple sur la liste « Sans classe » de `StudentsScreen`.
- Tests unitaires, `tsc`, migration PGlite (`hub:db:prepare`) et `impeccable detect` verts.

## Migration (Audit A5 résolu)

- Ajout de `enum EnrollmentMovementType` (`NEW_ENROLLMENT`, `TRANSFER_IN`, `READMISSION`, `RE_ENROLLMENT`, `PROMOTION`, `REPEAT`) et de la colonne `movementType EnrollmentMovementType @default(NEW_ENROLLMENT)` sur `Enrollment` (`apps/web/prisma/schemas/people.prisma`, migration `20261221160000_enrollment_movement_type`).
- `Enrollment.enrolledAt` existe déjà et accepte une date d'entrée explicite.

## Livrables (Lot 4)

| # | Livrable | Fichiers |
| --- | --- | --- |
| 4.1 | Migration `Enrollment.movementType` + mise à jour `createEnrollmentInTx` (`enrolledAt`, `movementType`) | `apps/web/prisma/schemas/people.prisma`, `apps/web/prisma/migrations/20261221160000_enrollment_movement_type/migration.sql`, `apps/web/src/services/enrollment/database/enrollment.mutations.ts` |
| 4.2 | Politique pure `planBulkEnrollment` : évalue chaque affectation `(studentId, classroomId)` via `checkCreate`, calcule les places restantes et dépassements par classe, regroupe par classe, résume les frais par classe si `generateFees` est vrai | `apps/web/src/modules/admission/planBulkEnrollmentPolicy.ts` + `apps/web/tests/planBulkEnrollmentPolicy.test.ts` |
| 4.3 | Orchestrateur `enrollStudentsInBulk` (`dryRun` vrai par défaut, plafond 500 élèves, supporte classe unique OU affectations multi-classes, transaction atomique tout-ou-rien avec verrou classe + frais optionnels `StudentFee`) + `enrollStudentsInBulkAction` exposé dans `lib/rpc/actions.ts` | `apps/web/src/modules/admission/enrollStudentsInBulk.ts`, `apps/web/src/services/enrollment/actions/enrollment.mutations.ts`, `apps/web/src/lib/rpc/actions.ts` |
| 4.4 | Codes d'erreur stables (`BULK_ENROLLMENT_EMPTY`, `BULK_ENROLLMENT_TOO_MANY`, `BULK_ENROLLMENT_REFUSED`) | `packages/types/src/errors.ts`, `apps/desktop/src/lib/studentErrorMessages.ts` |
| 4.5 | Logique pure de sélection & d'enchaînement bureau | `apps/desktop/src/lib/bulkEnrollmentSelection.ts` + `.test.ts` |
| 4.6 | Écran `BulkEnrollmentDialog.tsx` (mode Impeccable Operate : panneau d'aide latéral `HelpDrawerButton`, élagage de la liste, classe cible avec jauge de places restantes ou regroupement multi-classes issu de l'import, type de mouvement, date d'entrée modifiable, option frais avec aperçu des montants, 1 seule action primaire désactivée si refus/dépassement) | `apps/desktop/src/screens/students/BulkEnrollmentDialog.tsx` |
| 4.7 | Branchement dans `StudentsScreen.tsx` (cases à cocher, « Tout sélectionner », barre d'action contextuelle « N sélectionnés · Inscrire en classe ») et dans `ImportTab.tsx` (bouton « Inscrire par classe » à l'étape 4 si la colonne Classe était renseignée) | `apps/desktop/src/screens/StudentsScreen.tsx`, `apps/desktop/src/screens/students/ImportTab.tsx` |

