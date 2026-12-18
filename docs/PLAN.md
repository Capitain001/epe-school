# Plan d'implémentation — modélisation phase 3

État : schéma `implementation/schema/` **validé** (`prisma validate`, Prisma 7.10.1, 81 modèles, 48 enums) ;
contraintes SQL `implementation/post-migrate/` **testées sur PostgreSQL 16 et sur le DDL réel dans PGlite 0.6.3** (`prisma migrate diff --from-empty`, chargement, double passe idempotente, exclusions GiST et triggers différés).
Rien n'est encore fusionné dans `apps/web` : `implementation/` est le bac à sable de modélisation, et `docs/PLAN.md` est l'unique document de référence (pas de doublon `implementation/PLAN.md`).

## 1. Ce qui a changé par rapport à `apps/web/prisma/schemas`

### Modèles existants modifiés
| Modèle | Changement |
|---|---|
| `TimetableSlot` | `startTime`/`endTime` remplacés par `periodId` → `TimePeriod`. **Pas** d'unicité (classe, jour, période) : groupes LV2/options légitimes, et un créneau soft-deleted ne doit pas bloquer la recréation. |
| `Payment` | `studentFeeId` supprimé ; imputation via `PaymentAllocation`. + `@@unique([id, schoolId])`, index `(schoolId, paidAt)`. |
| `StudentFee` | + `discountPolicyId` (FK composite), `installments`, `allocations`. `discount` reste le montant **effectif** copié à l'attribution. |
| `Grade` | `score` nullable + `status: GradeStatus`. CHECK : `score` non nul ⇔ `GRADED`. |
| `GuardianStudent` | + `isFinancialResponsible`, `canPickUp`, `hasLegalCustody` (trois droits distincts). |
| `StudentInfo` | + `nationalId` (unique par école si renseigné). Placé ici et non sur `Student` : donnée rare, déclarée à l'admission, comme la provenance et le médical. |
| `Teacher` | + `hireDate`, `employmentType` (nullable, pas de défaut inventé). |
| `Enrollment`, `Classroom`, `Term`, `Subject`, `Cycle`, `GradeLevel`, `AcademicYear`, `Room`, `School`, `User` | relations inverses uniquement. |
| `PermissionResource` | + `APPLICANT`, `DISCIPLINE`, `REPORT_CARD`, `CLASS_COUNCIL`, `IMPORT`, `ANNOUNCEMENT`, `DISCOUNT`. |
| `Resource` | + `ATTENDANCE_JUSTIFICATION`, `DISCIPLINE_INCIDENT`, `APPLICANT`. |

### Nouveaux modèles
- `attendance.prisma` : `TimePeriod`, `AbsenceJustification`, `SlotException`, `LessonLog`
- `evaluation.prisma` : `GradingScale`, `SubjectAppreciation`, `ClassCouncil`, `CouncilDecision`, `ReportCard`
- `finance.prisma` : `FeeInstallment`, `PaymentAllocation`, `DiscountPolicy`, `PaymentTransaction`
- `admission.prisma` : `Applicant`, `StudentExit`
- `import.prisma` : `ImportBatch`, `ImportRow`
- `sync.prisma` : `NumberRange`, `SyncReceipt`
- `discipline.prisma` : `DisciplineIncident`, `DisciplineSanction`
- `communication.prisma` : `Announcement`, `AnnouncementDelivery`

### Écarts volontaires par rapport à `proposal-phase3.prisma`
1. **`PaymentAllocation → FeeInstallment`** : FK composite `(installmentId, studentFeeId, schoolId)` vers un `@@unique([id, studentFeeId, schoolId])`. La proposition n'utilisait que `(installmentId, schoolId)` : on pouvait imputer sur l'échéance d'un *autre* frais.
2. **`TimetableSlot` sans `@@unique(classe, jour, période)`** (voir ci-dessus). Les conflits classe/enseignant/salle restent applicatifs.
3. **`ReportCard`** : ajout de `version`, `revokedAt`, `revokeReason`. La proposition avait `@@unique([enrollmentId, termId])`, qui interdit de ré-émettre après révocation, et qui ne protège pas le bulletin annuel (`termId NULL`, NULL distincts en Postgres). Remplacé par `@@unique([enrollmentId, termId, version])` + index partiels `PUBLISHED`.
4. **`SlotException.periodId`** ajouté : `MOVED` couvre aussi un changement d'heure, pas seulement de salle.
5. **`Applicant.studentId @unique`** : un candidat donne au plus un élève.
6. **`NumberRange`** : exclusion GiST en base ; la proposition laissait le chevauchement possible.
7. Index et `updatedAt` ajoutés là où une lecture fréquente ou une modification existe.

## 2. Garanties en base (`post-migrate/`)

Convention du dépôt (`apps/web/prisma/post-migrate/`) : un fichier SQL idempotent par domaine (`DROP … IF EXISTS` puis `ADD`), numéroté, exécuté après la migration Prisma. Les nouveaux fichiers s'insèrent entre `30_academic.sql` et la suite.

| Fichier | Garantit |
|---|---|
| `35_admission.sql` | un candidat lié à un élève est `ADMITTED` |
| `40_timetable.sql` | format `HH:MM`, début < fin, pas de chevauchement de périodes par école (GiST) ; `SUBSTITUTED` ⇒ remplaçant ; `MOVED` ⇒ salle ou période ; justification : dates ordonnées, `PENDING` ⇔ pas de relecteur |
| `50_evaluation.sql` | score ⇔ `GRADED` ; une échelle par cycle + une défaut par école ; un seul bulletin `PUBLISHED` par (inscription × période), annuel inclus ; snapshot immuable hors `DRAFT` |
| `55_finance.sql` | montants > 0 ; remise % ∈ [0,100] ; **Σ imputations = montant du paiement** (contrainte différée, vérifiée au COMMIT) ; état de rapprochement Mobile Money |
| `60_sync.sql` | plages de numéros sans chevauchement par (école, séquence) |
| `70_communication.sql` | audience `CLASSROOM` ⇔ `classroomId` ; sanction : dates ordonnées |

Corrigé au test : la première version du trigger d'imputation était partagée entre `Payment` et `PaymentAllocation` et plantait (`record "new" has no field "paymentId"`) ; elle est maintenant en trois fonctions. De même, `sequence::text` dans l'exclusion de `NumberRange` est refusé en expression d'index (cast d'enum non immuable) ; `btree_gist` compare directement les enums.

**Validation sur le DDL réel (PGlite 0.6.3)** : exécuté via `prisma migrate diff --from-empty --to-schema implementation/schema --script` sur PGlite 0.6.3 avec `00_extensions.sql`, `30_academic.sql` et les 6 nouveaux scripts `implementation/post-migrate/*.sql` en double passe idempotente. Confirmé sur PGlite : exclusion GiST `no_number_range_overlap` (`enum WITH =`), exclusion GiST `no_time_period_overlap` (bords contigus acceptés, chevauchement rejeté), et trigger différé `ctrg_payment_fully_allocated` (paiement non imputé rejeté au `COMMIT`, paiement + imputation acceptés dans la même transaction).

## 3. Décisions et risques

- **D1** *(validé)* Une seule grille horaire par école (pas de grille par cycle ni par année en v1). `TimePeriod` n'a ni `deletedAt` ni `isActive` : modifier les horaires d'une période modifie aussi l'affichage des créneaux historiques (assumé en v1).
- **D2** *(priorité confirmée : l'historique des paiements prime)* Un paiement n'est jamais supprimé : annulation = `canceledAt` + `cancelReason`, et ses imputations sont neutralisées dans le calcul du solde, jamais supprimées. Le payeur réel n'a pas à être modélisé : `Payment` garde montant, date, reçu, caissier ; `PaymentTransaction.payerPhone` garde la trace côté Mobile Money.
- **D3** *(validé : trop-perçu accepté)* Aucune contrainte `allocation ≤ solde`, ni en base ni en service. Le solde d'un frais peut devenir négatif : c'est un **crédit** affiché comme tel (avance). Quand le `StudentFee` de l'année suivante est créé, le service peut **déplacer** l'imputation excédentaire vers ce frais (`UPDATE PaymentAllocation.studentFeeId` dans une transaction, avec une ligne `AuditLog`) ; le `Payment`, son montant et son reçu ne bougent jamais, et l'invariant Σ imputations = montant reste vrai. Aucun changement de schéma nécessaire.
- **D4** Politique `ABSENT` (0 ou exclu de la moyenne) : lue dans `School.settings`, pas en colonne, tant qu'une seule politique par école suffit.
- **R1** Migration des données existantes (section 4) : c'est le point le plus risqueux.
- **R2** `ReportCard.data` est un snapshot JSON : si le format évolue, versionner le contenu (`data.schemaVersion`) dès la première publication.
- **R3** `DISCIPLINE` : lecture jamais couverte par le seul socle de propriété (un parent ne lit pas les incidents des autres, un enseignant ne lit que par permission).
- **R4** *(choix technique retenu)* Purge des données brutes : lignes d'import (`ImportRow.data`) supprimées 30 jours après application ou annulation du lot ; `SyncReceipt` supprimés après 90 jours ; `PaymentTransaction.rawPayload` vidé 90 jours après rapprochement (la ligne elle-même, avec `providerRef`, montant et statut, est conservée : c'est de l'historique de paiement). Tâche planifiée au lot 7, durées dans une constante de configuration.

## 4. Migration depuis la base actuelle (expand → contract)

Les migrations existantes sont `20261213…init` à `20261216…initialise` : la base peut déjà contenir des données.

1. **Expand** : créer les nouvelles tables ; ajouter `TimetableSlot.periodId` **nullable**, `Grade.status` avec défaut `GRADED`, les colonnes de droits de `GuardianStudent`.
2. **Backfill** :
   - `TimePeriod` : une ligne par couple distinct `(schoolId, startTime, endTime)` des créneaux existants, `order` par heure de début, `label` « P1 », « P2 »… (renommables) ; puis `UPDATE TimetableSlot SET periodId = …`.
   - `PaymentAllocation` : une ligne par `Payment` existant, `amount = Payment.amount`, `studentFeeId = Payment.studentFeeId`.
   - `GuardianStudent` : `isFinancialResponsible = isPrimary` (approximation acceptée : le payeur n'a pas d'incidence sur l'historique des paiements, qui ne dépend pas de ce champ).
3. **Contract** (migration suivante, après vérification) : `periodId NOT NULL`, suppression de `startTime`/`endTime` et de `Payment.studentFeeId`, puis copie et activation de `55_finance.sql` dans `apps/web/prisma/post-migrate/` (**ne pas** l'y placer dès l'*expand*, car `applyHubDatabaseSetup.ts` exécute automatiquement tous les `post-migrate/*.sql` au démarrage du hub, ce qui rejetterait tout paiement sans imputation avant le backfill).
   - *Note de compatibilité client* : au passage de `TimetableSlot` vers `periodId`, `/api/sync/roster` projette `period.startTime` et `period.endTime` afin de ne rien casser dans `apps/teacher` ni `packages/local-db`.

## 5. Ordre de mise en œuvre (aligné sur `docs/tasks/roadmap.md`)

| Étape | Contenu | Dépend de |
|---|---|---|
| **A** | Fusionner `implementation/schema` → `apps/web/prisma/schemas` (en passe *expand* si des données existent : `periodId` nullable, `startTime`/`endTime` et `Payment.studentFeeId` conservés jusqu'au *contract*, ou bascule directe sur base vierge avec mise à jour immédiate de `timetable-slot`, `/api/sync/roster` et `seedDemoSchool.ts`), copier `post-migrate/*` (hors `55_finance.sql` tant que le *contract* n'est pas passé), `prisma validate` + `generate` | — |
| **Lot 2 – Personnes** | `guardian`, `guardian-student` (+3 droits), `teacher-subject`, `teacher` (hireDate/type) ; `applicant` (admission = 1 transaction User + Student + Enrollment + StudentFee), `student-exit` ; `import` (dry-run puis application) | A |
| **Lot 3 – Appel** | `time-period` (écran grille horaire) → migrer `timetable-slot` vers `periodId` ; `absence-justification` (approbation = passage des `Attendance` à `justified`, même transaction) ; `slot-exception`, `lesson-log` (P2) | Lot 2 |
| **Lot 5 – Notes** | `grading-scale`, `grade` (`status`), `subject-appreciation`, `class-council` (+ décisions), `report-card` (publication conditionnée à la clôture du conseil ; révocation = nouvelle version) | Lot 2 |
| **Lot 6 – Finance** | `discount-policy`, `fee-installment`, `payment` + `payment-allocation` (une transaction : paiement puis imputations), `payment-transaction` (idempotence sur `providerRef`, rapprochement manuel), relances (service + `Notification`) | Lot 2 |
| **Lot 7 – Production** | `number-range` (attribution de plages au hub, repli en cas d'épuisement), `sync-receipt` généralisé à `attendance-sync`, purges R4 | tout |
| **P2** | `discipline`, `announcement` (+ livraisons et accusés de lecture) | Lots 2, 3 |

Chaque service suit le skill `service-module-pattern` (couche DB + actions + cache, `ts:check`, `generate:naming`, `generate:types-check`, `generate:api --check`). Chaque règle métier listée en « applicatif » ci-dessus a un test dédié.

## 6. Règles applicatives que la base ne garantit pas

- `Grade.score ≤ Evaluation.maxScore`, et refus si l'évaluation est verrouillée.
- Σ échéances = `amountDue − discount` (l'imputation peut dépasser le solde : crédit, voir D3).
- Conflits classe / enseignant / salle d'un `TimetableSlot`, et refus d'une `TimePeriod` marquée `isBreak = true` sur un `TimetableSlot` ou une `SlotException` (`MOVED`).
- `ReportCard` : publication seulement si le `ClassCouncil` de la période est clôturé.
- Admission : création atomique User + Student + Enrollment + StudentFee, matricule pris dans la plage de l'appareil quand hors ligne.
- Tout `resourceId` polymorphe (`Document`, `Comment`) vérifié `∈ schoolId` à l'écriture, y compris pour les trois nouvelles valeurs de `Resource`.

## 7. Décisions prises

1. Trop-perçu accepté : le solde peut être négatif (crédit), voir D3.
2. Grille horaire unique par école : suffisant, voir D1.
3. Durées de rétention : laissées au choix technique, voir R4.
4. Backfill `isFinancialResponsible = isPrimary` : approximation acceptée ; l'essentiel est la conservation de l'historique des paiements, voir D2.

Aucune de ces décisions ne modifie le schéma ni le SQL.
