# Plan d'implémentation — Phase 4, Partie A (lots métier 4.1 → 4.3)

> Statut : **Aligné sur le schéma et l'état réel du projet** (post-Phase 3 + P2).  
> Contraintes : **aucun changement de schéma Prisma**, aucune nouvelle infra. Conventions : `skills/service-module-pattern/SKILL.md`, UI sobre à plat (`@epe/ui`, `rounded-xs` max, pas d'effet card), `VIEWS.length <= 9` sur `apps/desktop`.  
> Référence globale : [PLAN-PHASE4.md](../PLAN-PHASE4.md) (la Partie B / T1–T6 reste hors périmètre de ce plan).

---

## Ordre et parallélisme

- `4.1 → 4.2` : séquentiel (4.2 réutilise les frais/paiements et étend `modules/import`).
- `4.3` : indépendant, peut avancer en parallèle de `4.1` (les services `discipline-incident`, `discipline-sanction`, `announcement`, `announcement-delivery` et `modules/communication/publishAnnouncement.ts` existent déjà).

---

## Règles transverses

- **Fonctions pures testées isolément** (sans Prisma) :
  - règles mono-modèle dans `apps/web/src/services/<model>/policy.ts` (`computeCashClosure`, `canTransitionExpense`, …) ;
  - orchestrateurs et calculs multi-modèles dans `apps/web/src/modules/<domaine>/*.ts` (`promoteClassroom`, `computeVacataireHours`, …).
  - Les `*Action` restent minces : `requirePermission` → `validate` / `validateWithId` → orchestrateur ou transaction → `logAuditAsync`.
- **Transactions & PGlite mono-connexion** : toute écriture multi-tables passe par `prisma.$transaction(async (tx) => …)`. À l'intérieur d'une transaction, **jamais** d'appel à l'instance globale `prisma` (tout passe par `tx` ou est pré-lu avant la transaction). `logAuditAsync` est appelé après commit.
- **Montants (`Decimal(12, 2)`)** : mêmes types et arrondis que `Payment` (`apps/web/src/services/payment/policy.ts`). Pas de sommes en flottants JS : agréger côté DB (`aggregate`) ou convertir en centimes entiers (`Math.round(n * 100)`) dans les fonctions pures.
- **Soft delete** : filtre `deletedAt: null` centralisé dans les requêtes de service, jamais dans les écrans.
- **Permissions RBAC** (`PermissionResource` × `PermissionAction` dans `tenant.prisma`) :
  - `CASH_SESSION` : `READ`, `CREATE` (ouvrir), `UPDATE` (clôturer)
  - `EXPENSE` : `READ`, `CREATE`, `UPDATE` (éditer / marquer `PAID`), `DELETE`, `APPROVE` (approuver ou rejeter, avec garde applicative `approvedById !== recordedById`)
  - `ENROLLMENT` : `CREATE` (promotion / réinscription en lot)
  - `IMPORT` : `CREATE` (+ `GRADE / UPDATE` pour l'import de notes)
  - Exports CSV : `<RESOURCE> / EXPORT` (`STUDENT`, `PAYMENT`, `FEE`, `GRADE`, `TEACHER`)
  - Discipline / Annonces : `DISCIPLINE` (strict R3, jamais scopé par propriété), `ANNOUNCEMENT`
- **Intégration `apps/desktop`** : la sidebar compte déjà 9 vues (`VIEWS.length <= 9` imposé par `views.test.ts`). Tous les nouveaux écrans sont montés en **onglets / sous-onglets à plat** dans les vues existantes.

---

## Lot 4.1 — Caisse & Trésorerie (**Livré** — 19 déc. 2026)

> Points d'audit traités :
> - **A1** : index uniques partiels `uq_cash_session_open_per_cashier` (`WHERE "closedAt" IS NULL`) et `uq_expense_category_name_active` (`WHERE "deletedAt" IS NULL`) ajoutés dans `post-migrate/55_finance.sql`, violation `P2002` traduite en `CONFLICT`.
> - **A2** : tests centimes étendus (`0,10 + 0,20` et montants proches de `10¹⁰`) dans `lot41TreasuryRules.test.ts`.
> - **A3 / A4** (optionnels, différés pour garder zéro migration Prisma) : si une migration ultérieure ajoute `paidAt`/`paymentMethod`/`rejectionReason`/`cashSessionId` sur `Expense`, on rattachera alors les sorties espèces à `CashSession`.

### État actuel du schéma (`finance.prisma`)
- `CashSession` : `id, schoolId, cashierId, openedAt, closedAt (DateTime?), initialBalance, finalTheoreticalBalance, finalActualBalance, difference, notes`. **Pas de colonne `status`** : une session ouverte se caractérise par `closedAt IS NULL` (inutile de dupliquer cet état dans un enum). Relation existante : `payments Payment[]`.
- `ExpenseCategory` : `id, schoolId, name, description, deletedAt`. Pas de `@@unique([schoolId, name])` en DB.
- `Expense` : `id, schoolId, categoryId, amount, description, date, status (PENDING | APPROVED | REJECTED | PAID), recordedById, approvedById, deletedAt`. Pas de colonnes `rejectionReason`, `paidAt`, `paymentMethod` ni `cashSessionId` (zéro migration : le motif de rejet et les métadonnées de règlement sont consignés dans `AuditLog.details`).

### Tâches (dans l'ordre)

1. **`cash-session`** (`apps/web/src/services/cash-session/`)
   - `policy.ts` : fonction pure `computeCashClosure(initialBalance, cashPayments, finalActualBalance)` → retourne `{ theoreticalBalance, difference }` en centimes entiers (exclut les paiements annulés `isCanceled === true` et tout paiement non `CASH`).
   - `openCashSessionAction(initialBalance, notes?)` (`CASH_SESSION / CREATE`) : vérifie dans `prisma.$transaction` qu'aucune session avec `closedAt: null` n'existe pour `(schoolId, cashierId)` puis crée la session.
     - *Dette SQL à consigner* : index unique partiel sur `CashSession(schoolId, cashierId) WHERE "closedAt" IS NULL` (à ajouter lors d'une prochaine migration technique).
   - `closeCashSessionAction(id, finalActualBalance, notes?)` (`CASH_SESSION / UPDATE`) :
     - refuse si la session est déjà clôturée (`closedAt !== null`) ;
     - calcule `finalTheoreticalBalance` à partir de `initialBalance + Σ Payment(cashSessionId = id, method = CASH, isCanceled = false)` et `difference = finalActualBalance - finalTheoreticalBalance` ;
     - exige `notes` non vide si `difference !== 0` ;
     - fixe `closedAt = new Date()`. Une session clôturée est **immuable** (aucune édition ni rattachement ultérieur).
   - `getOpenCashSessionAction`, `listCashSessionsAction` (`CASH_SESSION / READ`).

2. **Rattachement automatique dans `modules/finance/recordPayment.ts`**
   - Si `input.cashSessionId` est fourni : vérifier avant transaction que la session appartient à `schoolId` et est ouverte (`closedAt === null`), sinon `BAD_REQUEST`.
   - Si `input.method === 'CASH'` et `!input.cashSessionId` : pré-lire la session ouverte (`closedAt: null`) de `(schoolId, recordedById)`. Si trouvée, rattacher `cashSessionId` ; sinon laisser `null` (non bloquant ; l'UI affiche un bandeau discret « Paiement espèces enregistré hors session de caisse »).

3. **`expense-category`** (`apps/web/src/services/expense-category/`)
   - CRUD + soft delete (`EXPENSE` permissions).
   - Unicité du `name` par école insensible à la casse (`mode: 'insensitive'`, `deletedAt: null`) vérifiée au service (*dette SQL* : index unique partiel sur `(schoolId, lower(name)) WHERE "deletedAt" IS NULL`).
   - Suppression refusée (`CONFLICT`) si au moins une `Expense` non soft-deleted y est rattachée.

4. **`expense`** (`apps/web/src/services/expense/`)
   - `policy.ts` : machine à états pure `canTransitionExpense(from, to)` :
     - `PENDING → APPROVED | REJECTED`
     - `APPROVED → PAID`
     - Toute autre transition refusée.
   - `createExpenseAction` (`EXPENSE / CREATE`, `status: 'PENDING'`, `recordedById = session.userId`).
   - `approveExpenseAction(id)` (`EXPENSE / APPROVE`) : refuse si `expense.recordedById === session.userId` (séparation créateur / approbateur), passe à `APPROVED` avec `approvedById = session.userId`.
   - `rejectExpenseAction(id, reason)` (`EXPENSE / APPROVE`) : exige `reason` non vide, refuse si `recordedById === session.userId`, passe à `REJECTED`, enregistre `{ reason }` dans `AuditLog.details`.
   - `markExpensePaidAction(id, { paymentMethod?, paidAt?, notes? })` (`EXPENSE / UPDATE`) : exige `status === 'APPROVED'`, passe à `PAID` (met à jour `date` si `paidAt` fourni), enregistre `{ paymentMethod, paidAt, notes }` dans `AuditLog.details`.
   - Audit systématique sur chaque transition.

5. **Synthèse de trésorerie** (`apps/web/src/modules/finance/treasurySummary.ts` + action)
   - `getTreasurySummaryAction({ from, to })` (`PAYMENT / READ` + `EXPENSE / READ`) :
     - intervalle `[from, to)` interprété dans `school.timezone` ;
     - encaissements : `Payment` non annulés (`isCanceled: false`), groupés par `PaymentMethod` + total ;
     - décaissements : `Expense` (`deletedAt: null`) **`PAID` uniquement**, groupés par catégorie + total ;
     - solde net = encaissements − dépenses `PAID` ;
     - indicateur séparé « Engagé à payer » = somme des `Expense` en statut `APPROVED` (non déduit du solde).

6. **UI `apps/desktop`** (`FinanceTab` dans `StudentsScreen.tsx`)
   - Deux nouveaux sous-onglets à plat dans `FinanceTab` :
     - *Caisse* : ouverture / clôture de session, affichage du théorique / compté / écart coloré (vert si 0, rouge/ambre sinon), historique des sessions.
     - *Dépenses & Trésorerie* : bande de synthèse à plat (encaissements par mode, dépenses `PAID`, engagé `APPROVED`, solde net) + table filtrable des dépenses avec actions de transition conditionnées aux permissions + gestion des catégories.
   - Avertissement non bloquant dans `PaymentsPanel` lorsqu'un paiement `CASH` est enregistré sans session ouverte.

### Tests & vérifications (4.1)
- Tests unitaires : `computeCashClosure` (annulés exclus, écart nul / positif / négatif), `canTransitionExpense` (toutes transitions valides/invalides), garde `approvedById !== recordedById`, rattachement auto `recordPayment` (session ouverte / session absente / session clôturée refusée), `getTreasurySummary` (période vide, paiements annulés exclus, `APPROVED` isolé de `PAID`).
- `generate:types --all`, `generate:types-check`, `generate:naming`, `turbo ts:check`, tests desktop + `vite build`.

---

## Lot 4.2 — Rentrée rapide & Import / Export

### 4.2.a Réinscription en lot — `apps/web/src/modules/admission/promoteClassroom.ts`
- **Entrée** : `sourceClassroomId`, `targetAcademicYearId`, `mapping` (`promotedClassroomId` pour `PROMOTED`, `repeatClassroomId` optionnel pour `REPEAT`).
- **Fonction pure** `planClassroomPromotion(enrollments, existingTargetStudentIds, mapping)` :
  - `PROMOTED` → cible `promotedClassroomId` ;
  - `REPEAT` → cible `repeatClassroomId` (même `gradeLevelId` sur l'année cible) ;
  - `EXCLUDED` → aucune nouvelle inscription (clôture uniquement) ;
  - `finalDecision === null` → classé en `missingDecision` (jamais deviné) ;
  - élève déjà inscrit (`Enrollment` actif ou existant) sur `targetAcademicYearId` → classé en `skippedAlreadyEnrolled` (**idempotence** : relancer = no-op).
- **Modes** :
  - `previewClassroomPromotionAction` (`ENROLLMENT / CREATE`, `dryRun` : lecture seule, renvoie le plan détaillé + compteurs) ;
  - `commitClassroomPromotionAction` (`ENROLLMENT / CREATE`) : **une transaction par classe** (`prisma.$transaction`) qui passe les anciennes `Enrollment` concernées à `COMPLETED`, crée les nouvelles `Enrollment` (`ACTIVE`), et génère les `StudentFee` depuis les `FeeStructure` de l'année/niveau cible. Audit en fin de commit.
- **Hors périmètre** (indiqué explicitement dans l'UI) : report automatique des soldes impayés de l'année N-1.
- **UI** (`ClassroomsScreen.tsx`, onglet ou tiroir *Réinscription en lot*) : assistant plat en 3 étapes (sélection classe + année cible + mapping → aperçu du plan avec compteurs et liste des décisions manquantes → confirmation).

### 4.2.b Import des notes — `ImportKind.GRADES`
- **Réutilisation directe** de `import-batch`, `import-row`, `modules/import/policy.ts` et `modules/import/runImport.ts` (`ImportKind.GRADES` existe déjà dans `import.prisma`).
- **Colonnes attendues** : `matricule` (clé primaire élève, jamais le nom), `evaluationId` (ou sélectionnée en en-tête du lot pour éviter de répéter un UUID par ligne), `note` (nombre ou code `ABS` / `DISP`).
- **Validation par ligne** (dry-run en `ImportBatch` statut `PREVIEW`) :
  - résolution `matricule → Student → Enrollment` dans la classe de l'évaluation ;
  - évaluation non verrouillée (`isLocked === false`) ;
  - si `ABS` → `status: 'ABSENT', score: null` ; si `DISP` → `status: 'EXCUSED', score: null` ; sinon `status: 'GRADED'` avec `0 <= score <= evaluation.maxScore` (respect du `CHECK` SQL `50_evaluation.sql`).
- **Commit** (`IMPORT / CREATE` + `GRADE / UPDATE`) :
  - **upsert sur `@@unique([evaluationId, enrollmentId])`** (réimport sûr et idempotent) ;
  - refusé si le dry-run contient des erreurs bloquantes, sauf option explicite `skipErrorRows: true`.
- **Rapport d'erreurs** : exportable en CSV (`ligne;matricule;motif`) via l'utilitaire 4.2.c.

### 4.2.c Export tabulaire client (`apps/desktop/src/lib/exportTable.ts`)
- Utilitaire pur unique :
  - encodage **UTF-8 avec BOM** (`\uFEFF`), séparateur `;`, fin de ligne `\r\n`, échappement RFC 4180 des guillemets ;
  - **anti-injection de formules** : préfixer par `'` toute cellule commençant par `=`, `+`, `-`, `@` (ou précédée d'espaces/tabulations menant à ces caractères).
- **Exports branchés** (boutons discrets dans les écrans existants, conditionnés à `<RESOURCE> / EXPORT`) :
  1. Liste de classe (`ClassroomsScreen` / `StudentsScreen`)
  2. Encaissements sur période (`FinanceTab → PaymentsPanel`)
  3. Impayés / échéances en retard (`FinanceTab → OverduePanel`)
  4. Résultats d'évaluation / classe (`ClassroomsScreen → EvaluationsTab`)
  5. Rapport d'erreurs d'import (`ImportTab`)
- XLSX hors périmètre (le CSV `;` + BOM UTF-8 s'ouvre directement dans Excel FR).

### Tests & vérifications (4.2)
- Tests unitaires : `planClassroomPromotion` (toutes décisions + `null` + idempotence), `validateGradeImportRows` (`ABS`, `DISP`, bornes `maxScore`, `isLocked`, élève hors classe), `exportTable` (BOM, `;`, `\r\n`, guillemets, anti-injection `= + - @`).
- Test d'intégration PGlite : promotion dry-run → commit → re-commit no-op ; import de notes dry-run → commit → réimport upsert.

---

## Lot 4.3 — Discipline, Annonces & Heures vacataires

### État actuel du backend
- Déjà en place (P2) : `discipline-incident`, `discipline-sanction` (garde stricte `DISCIPLINE` R3 + audit), `announcement`, `announcement-delivery`, `modules/communication/publishAnnouncement.ts`.
- Schémas à respecter sans modification :
  - `AnnouncementAudience` = `ALL_GUARDIANS | ALL_STAFF | CLASSROOM | INDIVIDUAL` (pas de ciblage `GradeLevel`).
  - `SlotExceptionKind` = `CANCELED | SUBSTITUTED | MOVED` (pas de type « séance supplémentaire » hors emploi du temps).

### Tâches

1. **UI Discipline** (`apps/desktop`)
   - Onglet *Discipline* dans `StudentsScreen.tsx` (liste filtrable incidents & sanctions, création d'incident, ajout de sanction rattachée à un incident, soft delete uniquement, jamais de suppression physique) + section *Discipline* dans `StudentDrawer`.
   - Contrôle d'affichage strict sur la permission `DISCIPLINE`.

2. **UI Annonces** (`apps/desktop`)
   - Onglet *Annonces* (dans `HomeScreen.tsx` ou `StudentsScreen.tsx`) : composition, ciblage parmi les 4 audiences existantes (`ALL_GUARDIANS`, `ALL_STAFF`, `CLASSROOM`, `INDIVIDUAL`), publication via `publishAnnouncement`, suivi des `AnnouncementDelivery`.
   - Au MVP, livraison = **in-app + texte copiable** pour diffusion manuelle WhatsApp/SMS (l'envoi automatisé relève de T5).

3. **Modèles de relance copiables** (`apps/desktop/src/lib/messageTemplates.ts`)
   - Modèles prédéfinis (relance impayé, convocation, absence injustifiée) avec interpolation pure côté client (`{nom_eleve}`, `{classe}`, `{montant_du}`, `{echeance}`, `{ecole}`).
   - Bouton « Copier » accessible depuis `OverduePanel` et `StudentDrawer`.
   - Registre de noms de variables documenté pour rester compatible avec T4 (moteur de documents/templates).

4. **Heures vacataires** (`apps/web/src/modules/teacher/vacataireHours.ts` + action + onglet `TeachersScreen.tsx`)
   - Fonction pure `computeVacataireHours({ slots, exceptions, lessonLogs, month, timezone })` :
     - génère les occurrences mensuelles des `TimetableSlot` de l'enseignant (`EmploymentType.VACATAIRE`, ou tout enseignant sur filtre) en utilisant la durée `period.endTime - period.startTime` ;
     - applique les `SlotException` :
       - `CANCELED` → retire l'occurrence au titulaire ;
       - `SUBSTITUTED` → retire au titulaire et crédite à `substituteTeacherId` ;
       - `MOVED` → retire de la date d'origine et crédite à la nouvelle date (gère les mois à cheval) ;
     - croise avec `LessonLog` : créneau avec `LessonLog` = **confirmé** (comptabilisé dans le total confirmé) ; créneau sans `LessonLog` = signalé **« à confirmer »** (affiché séparément, non compté d'office).
   - Vue mensuelle par enseignant dans un nouvel onglet *Heures vacataires* de `TeachersScreen.tsx` + export CSV (4.2.c).
   - **Hors périmètre** : taux horaire, calcul de paie, bulletins de salaire.

### Tests & vérifications (4.3)
- Tests unitaires : `computeVacataireHours` (`CANCELED`, `SUBSTITUTED` titulaire vs remplaçant, `MOVED` à cheval sur deux mois, `LessonLog` présent vs absent), `renderMessageTemplate` (variables présentes/manquantes), ciblage annonces (4 audiences).
- `turbo ts:check`, tests `apps/web` + `apps/desktop`, `vite build`, mise à jour de `docs/passasion.md`.
