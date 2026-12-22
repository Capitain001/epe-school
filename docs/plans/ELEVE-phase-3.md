# Phase 3 : Fiche élève en sections (Lot 7)

Plan : `docs/plans/ELEVE.md` · Progression générale : `docs/plans/ELEVE-progression.md`
Statut : **En cours : Lot 7 codé et testé ; recette manuelle à passer**
Dernière mise à jour : 2026-12-22

## Objectif

Transformer `StudentDrawer` d'un long formulaire empilé en une fiche élève structurée par sections, où chaque donnée a une source unique : en-tête fixe (identité, statut, boutons à compteurs), carte d'inscription en cours avec historique dépliable, famille et contacts complets (téléphone, responsable légal, payeur, autorisé à récupérer, **vit avec**, **contact d'urgence avec ordre**), liste de pièces « fourni / à fournir » non bloquante, et sections Santé / Notes confidentielles protégées par permission avec aide plein écran explicite.

## Fin quand

- La fiche élève présente un en-tête fixe (photo, nom, matricule, pastille de statut avec `HelpPopover`, boutons à compteurs vers *Inscriptions*, *Famille*, *Pièces* et *Santé/Notes*) et des sections séparées lisibles sans défilement infini.
- Les contacts familiaux affichent le téléphone (`Contact` par école), les 4 droits existants, **« vit avec »** et l'**ordre de contact d'urgence** (`1, 2, 3…`) ; un avertissement discret (jamais bloquant) signale l'absence de contact d'urgence.
- La carte « Inscription en cours » affiche l'année, la classe, le niveau, la date effective d'entrée et le type de mouvement, avec l'**historique dépliable** des inscriptions précédentes (aucun écrasement).
- La liste de pièces à fournir (*Acte de naissance, Certificat de sortie, Carnet de vaccination, Assurance scolaire, Photo d'identité*) est suivie en « fourni / à fournir » sans bloquer aucune inscription, à côté des pièces jointes T2a existantes.
- La santé (`medicalInfo`) et les notes confidentielles (`confidentialNotes`) ne sont lues et modifiées que par les rôles/permissions autorisés côté serveur (jamais cachées uniquement côté UI), avec une aide plein écran (`FullScreenInfoDialogButton`) expliquant qui voit quoi et pourquoi.
- Migration Prisma validée en double passe PGlite, tests unitaires, `tsc`, `vite build` et `impeccable detect` verts, puis recette manuelle passée.

## Audit du code avant démarrage (2026-12-21)

Vérifié sur le dépôt avant toute écriture :

| # | Point vérifié | Constat observé | Fichier | Conséquence Phase 3 |
| --- | --- | --- | --- | --- |
| C1 | Fiche élève actuelle | Formulaire vertical monolithique (identité, classe, tuteurs, lien pièces jointes, sortie, suppression). Aucun compteur, aucune navigation par section, pas d'historique d'inscriptions. | `apps/desktop/src/screens/students/StudentDrawer.tsx` | Restructurer en en-tête fixe + barre de sections à compteurs + sous-composants dédiés par section. |
| C2 | Indicateurs `GuardianStudent` (**Audit A8**) | Porte déjà `isPrimary`, `isFinancialResponsible`, `canPickUp`, `hasLegalCustody`. Manquent `livesWith` et `emergencyOrder`. | `apps/web/prisma/schemas/people.prisma:131-150`, `apps/web/src/services/guardian-student/validation.ts` | Ajouter `livesWith Boolean @default(false)` et `emergencyOrder Int?` par migration Prisma ; étendre les schémas Valibot et `StudentGuardiansSection`. |
| C3 | Téléphone des tuteurs sur la fiche | `Contact(schoolId, userId, phone)` existe et `services/contact/server.ts` a été créé en Phase 1, mais `createGuardianAction` / `updateGuardianAction` / `getGuardianStudents` ne lisent ni n'écrivent `Contact.phone`. | `apps/web/src/modules/guardian/manageGuardian.ts`, `apps/web/src/services/guardian-student/database/guardian-student.queries.ts` | Lire `Contact.phone` (scopé `schoolId`) dans `getGuardianStudents` et sauvegarder `phone` via `upsertContactInTx` dans `registerGuardian` / `editGuardian`. |
| C4 | `StudentInfo` (provenance, santé, pièces, notes) | Possède déjà `previousSchoolName`, `previousLevel`, `previousAverage`, `medicalInfo (Json?)`, `nationalId`. Seul `services/student-info/server.ts` minimal existe (Phase 1). | `apps/web/prisma/schemas/people.prisma:90-114`, `apps/web/src/services/student-info/server.ts` | Ajouter `confidentialNotes String?` et `documentChecklist Json?` sur `StudentInfo` ; compléter le service `student-info` (lecture/écriture filtrées par permissions). |
| C5 | Historique des inscriptions | `getEnrollments` lit déjà toutes les inscriptions (actives + clôturées), mais ne filtre pas par `studentId` et ne sélectionne ni `movementType`, ni `academicYear.name`, ni `gradeLevel.name`. | `apps/web/src/services/enrollment/database/enrollment.queries.ts:8-30` | Ajouter `getStudentEnrollmentsAction(studentId)` (ou filtre `studentId` dédié) renvoyant `movementType`, `enrolledAt`, `leftAt`, `status`, `isRepeater`, `classroom.name`, `academicYear.name`, `gradeLevel.name`. |
| C6 | Permissions RBAC | `DOCUMENT_MEDICAL` et `DISCIPLINE` existent déjà dans `PermissionResource` ; `resolveSchoolAccess` accorde d'office l'accès à `ADMIN` et `DIRECTOR`. | `apps/web/prisma/schemas/tenant.prisma:360-390`, `apps/web/src/services/auth/permission/resolveSchoolAccess.ts` | Contrôler l'accès serveur sur `DOCUMENT_MEDICAL` pour la santé (`medicalInfo`) et sur `DISCIPLINE` pour `confidentialNotes` (renvoyer `{ canReadMedical, canEditMedical, canReadConfidentialNotes, canEditConfidentialNotes }` et ne jamais envoyer les données non autorisées au client). |
| C7 | Décisions actées (`ELEVE-progression.md`) | Contact d'urgence recommandé mais non bloquant ; suivi pièces « fourni / à fournir » dès la Phase 3 sans fichier ; santé et notes restreintes par permission. | `docs/plans/ELEVE-progression.md` | Respect strict de ces 3 règles ; aucune modification de `tenant.prisma` ni `sync.prisma`. |

## Migration Prisma prévue

Une seule migration (`apps/web/prisma/migrations/20261221170000_student_profile_sections/migration.sql`), touchant uniquement `apps/web/prisma/schemas/people.prisma` :

- **`GuardianStudent`** :
  - `livesWith Boolean @default(false)` — indique si l'élève vit avec ce tuteur.
  - `emergencyOrder Int?` — ordre d'appel en cas d'urgence (`1`, `2`, `3`… ; `NULL` = non désigné en urgence).
- **`StudentInfo`** :
  - `confidentialNotes String?` — notes internes confidentielles du dossier (accès restreint).
  - `documentChecklist Json?` — suivi non bloquant des pièces à fournir (`{ birthCertificate, exitCertificate, vaccination, insurance, photo }`).

## Découpage des livrables (Lot 7)

### Serveur (`apps/web/src/`)

| # | Livrable | Détail | Fichiers |
| --- | --- | --- | --- |
| 7.1 | Migration `student_profile_sections` | Ajout des 4 colonnes sur `GuardianStudent` et `StudentInfo`, `prisma validate`, `prisma generate`, double passe PGlite `hub:db:prepare`. | `apps/web/prisma/schemas/people.prisma`, `apps/web/prisma/migrations/20261221170000_student_profile_sections/migration.sql` |
| 7.2 | Service `student-info` (complet, filtré par permissions) | Règles pures `policy.ts` (validation `medicalInfo` : groupe sanguin, allergies, traitement/remarques ; validation `documentChecklist` ; filtrage des champs selon les droits). Queries/mutations + actions RPC `getStudentProfileDetailsAction` et `upsertStudentProfileDetailsAction` : lecture/écriture de `nationalId`, provenance (`previousSchoolName`, `previousLevel`, `previousAverage`), `documentChecklist` sous `STUDENT` ; `medicalInfo` uniquement si `DOCUMENT_MEDICAL` ; `confidentialNotes` uniquement si `DISCIPLINE` (`ADMIN`/`DIRECTOR` inclus d'office). Audit sur modification de `medicalInfo` ou `confidentialNotes`. | `apps/web/src/services/student-info/{policy,validation,types,cache,server}.ts`, `database/`, `actions/`, `apps/web/src/cache/server/{key,graph}.ts`, `apps/web/src/lib/rpc/actions.ts` |
| 7.3 | Tuteurs : téléphone + `livesWith` + `emergencyOrder` | Étendre `guardian/validation.ts` (`phone?`, `livesWith?`, `emergencyOrder?`) et `guardian-student/validation.ts` (`livesWith?`, `emergencyOrder?`). Mettre à jour `modules/guardian/manageGuardian.ts` pour écrire `Contact.phone` via `upsertContactInTx`, et `guardian-student.queries.ts` pour remonter `phone` (depuis `Contact` filtré par `schoolId`) ainsi que `livesWith` et `emergencyOrder` (tri : principal, ordre d'urgence, date de création). | `apps/web/src/services/guardian/`, `apps/web/src/services/guardian-student/`, `apps/web/src/modules/guardian/manageGuardian.ts` |
| 7.4 | Historique d'inscriptions par élève | Exposer `getStudentEnrollmentsAction(studentId)` renvoyant les inscriptions de l'élève triées par `enrolledAt desc` avec `movementType`, `status`, `isRepeater`, `enrolledAt`, `leftAt`, `classroom.name`, `academicYear.name`, `gradeLevel.name`. | `apps/web/src/services/enrollment/{database,actions}/`, `apps/web/src/lib/rpc/actions.ts` |

### Bureau (`apps/desktop/src/`) — UX mode Impeccable *Operate*

| # | Livrable | Détail | Fichiers |
| --- | --- | --- | --- |
| 7.5 | Helpers purs de la fiche élève | `studentProfileView.ts` : définition des 5 pièces à fournir (`STUDENT_REQUIRED_DOCUMENTS`), calcul des compteurs (`fourni / 5`, nombre de tuteurs, nombre d'inscriptions, alerte « aucun contact d'urgence » non bloquante), tri des contacts d'urgence (`1, 2, 3…`), libellés des types de mouvement (`MOVEMENT_TYPE_LABEL`), résumé lisible de l'historique. | `apps/desktop/src/lib/studentProfileView.ts` + `.test.ts` |
| 7.6 | Contenus d'aide Phase 3 | Ajouter dans `studentHelp.ts` : `'student.status'` (pour `HelpPopover` sur la pastille de statut) et `'student.privacy'` (pour `FullScreenInfoDialogButton` expliquant qui voit la santé et les notes confidentielles, et pourquoi). | `apps/desktop/src/content/studentHelp.ts` |
| 7.7 | Refonte de `StudentDrawer.tsx` en sections | **En-tête fixe** : avatar, nom, matricule, pastille de statut + `HelpPopover`, et barre de navigation par sections avec compteurs (*Identité*, *Inscriptions (N)*, *Famille (N)*, *Pièces (X/5)*, *Santé & notes* — cette dernière affichée seulement si l'utilisateur a au moins un droit de lecture santé ou notes). Sous-composants dédiés : `StudentEnrollmentSection.tsx` (carte « Inscription en cours » avec année, classe, niveau, date effective, type de mouvement + historique dépliable + changement/retrait + sortie), `StudentGuardiansSection.tsx` (téléphone, 4 droits, « vit avec », ordre urgence 1/2/3, bannière non bloquante si aucun contact d'urgence), `StudentDocumentsSection.tsx` (checklist non bloquante « fourni / à fournir » + `DocumentAttachmentsPanel` T2a), `StudentSensitiveSection.tsx` (provenance/identifiant national + santé + notes confidentielles + `FullScreenInfoDialogButton` confidentialité). Mode création (« Nouvel élève ») conservé proprement à plat. | `apps/desktop/src/screens/students/StudentDrawer.tsx`, `StudentEnrollmentSection.tsx`, `StudentGuardiansSection.tsx`, `StudentDocumentsSection.tsx`, `StudentSensitiveSection.tsx` |

## Tests prévus

| Fichier | Cas clés |
| --- | --- |
| `apps/web/tests/studentProfilePolicy.test.ts` | Filtrage strict selon permissions (`DOCUMENT_MEDICAL` absent → `medicalInfo` jamais exposé ni modifiable ; `DISCIPLINE` absent → `confidentialNotes` jamais exposé ni modifiable ; `ADMIN`/`DIRECTOR` autorisés) ; validation `emergencyOrder` (entier ≥ 1 ou null) ; validation `documentChecklist` et `medicalInfo` |
| `apps/desktop/src/lib/studentProfileView.test.ts` | Calcul des compteurs (`3/5 pièces fournies`), détection absence de contact d'urgence (avertissement non bloquant), tri par ordre d'urgence (`1, 2, 3`), libellés de mouvement et historique d'inscriptions |
| `apps/desktop/src/content/studentHelp.test.ts` | Présence et validité des nouvelles clés `'student.status'` et `'student.privacy'` |

## Recette manuelle

1. **En-tête et sections** : ouvrir une fiche élève — l'en-tête fixe affiche photo, nom, matricule, pastille de statut avec popover d'aide, et les boutons à compteurs permettent de basculer proprement entre *Identité*, *Inscriptions*, *Famille*, *Pièces* et *Santé & notes*.
2. **Famille, téléphone et urgence** : ajouter un tuteur avec téléphone, « vit avec » et ordre d'urgence `1` ; vérifier que l'avertissement « Aucun contact d'urgence » disparaît ; modifier le téléphone et les indicateurs.
3. **Carte d'inscription & historique** : vérifier l'affichage de l'année, de la classe, du niveau, de la date d'entrée et du type de mouvement ; changer l'élève de classe puis déplier l'historique — les deux lignes apparaissent sans écrasement.
4. **Pièces à fournir (non bloquant)** : cocher 2 pièces sur 5 dans la checklist — le compteur affiche `2/5`, aucune inscription n'est bloquée, et les pièces jointes T2a restent accessibles dans la même section.
5. **Confidentialité & permissions** : cliquer l'aide plein écran sur *Santé & notes* (fermeture par Échap + retour focus) ; vérifier avec un compte sans `DOCUMENT_MEDICAL` ni `DISCIPLINE` que les données médicales et notes confidentielles ne sont jamais renvoyées ni affichées.

## Points à confirmer avant codage

1. **Champs de `medicalInfo` (santé)** : proposition légère et suffisante pour le terrain : `bloodGroup` (groupe sanguin, liste A+/A-/B+/B-/AB+/AB-/O+/O- ou inconnu), `allergies` (texte court), `chronicConditions` (antécédents/traitement en cours), `emergencyNote` (consigne médicale d'urgence). Convient-il ?
2. **Permission pour `confidentialNotes`** : proposition : `DISCIPLINE` (en plus de `ADMIN`/`DIRECTOR` d'office), pour rester sur les `PermissionResource` existants sans ajouter de nouvelle ressource RBAC. Convient-il ?

## Journal de la phase

| Date | Événement | Reste à faire |
| --- | --- | --- |
| 2026-12-21 | Audit pré-démarrage C1–C7 et rédaction du plan détaillé `ELEVE-phase-3.md` | Validation du plan par le propriétaire, puis codage des livrables 7.1 à 7.7 |
| 2026-12-22 | Plan validé ; livrables 7.1 à 7.7 codés : migration `20261221170000_student_profile_sections` (validée double passe PGlite), service `student-info` avec filtrage RBAC serveur (`DOCUMENT_MEDICAL` / `DISCIPLINE`), tuteurs enrichis (`Contact.phone`, `livesWith`, `emergencyOrder`), historique `getStudentEnrollmentsAction`, refonte de `StudentDrawer.tsx` en 5 sections avec en-tête fixe et compteurs (`StudentEnrollmentSection`, `StudentGuardiansSection`, `StudentDocumentsSection`, `StudentSensitiveSection`). Tests verts (`studentProfilePolicy` 4/4, desktop 119/119), `tsc` et `vite build` verts, `generate:naming` et `impeccable detect` propres. | Recette manuelle (5 points) |
