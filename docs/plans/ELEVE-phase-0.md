# Phase 0 : Socle

Plan : `docs/plans/ELEVE.md` · Progression générale : `docs/plans/ELEVE-progression.md`
Statut : **Terminée (B1 à B8 codés, tests verts et recette manuelle validée)**
Dernière mise à jour : 2026-12-21

## Objectif

Poser ce dont toutes les autres phases dépendent : aides à trois niveaux, erreurs lisibles, et paramètres (niveaux, séries, périodes) qui ne sont jamais écrits en dur. Rien de visible côté élève n'est livré ici, mais plus aucune erreur des écrans élèves ne doit rester sans explication.

## Fin quand

- Plus aucune erreur sans explication dans les écrans élèves.
- Les trois composants d'aide existent et sont réutilisés (un seul import dans le code, pas de copie).
- Niveaux, séries et périodes sont des données paramétrables par école et par année, avec des valeurs de départ pour le Togo modifiables.
- Tests verts, recette ci-dessous passée.

## Étape A : audit du dépôt (fait le 2026-12-20, commit `62e5b67`)

| # | Point audité | Constat | Fichier | Conséquence sur le plan |
| --- | --- | --- | --- | --- |
| A1 | Dialogue plein écran | **Existe.** `ReusableDialog` utilise `<dialog>` natif (`showModal`), Échap géré par `onCancel`, focus sur le bouton Fermer, fermeture au clic sur le fond. Le retour du focus au déclencheur est assuré par le navigateur. Prop `closeDisabled` présente | `packages/ui/src/ReusableDialog.tsx` | `FullScreenInfoDialogButton` est une fine enveloppe (icône `info` existante + `ReusableDialog`) : aucun nouveau dialogue |
| A2 | Panneau latéral et popover | **Panneau : existe** (`Drawer` dans `primitives.tsx`, déjà utilisé par `StudentDrawer`). **Popover : absent** de `@epe/ui` | `packages/ui/src/primitives.tsx` | Créer seulement le popover ; vérifier que `Drawer` convient à l'aide consultée en agissant |
| A3 | Codes d'erreur | **Pas de code stable.** Le contrat `RpcResult` prévoit un champ `code?` mais aucune action de `lib/rpc` n'en renvoie. Les erreurs sont du texte français libre (`ERRORS` dans `config/constants.ts`, dont `SERVER` = « Erreur interne — réessayez. »). Le client RPC rend `{ error }` et `useApiData` lève `ActionRefused(error)` : le texte serveur s'affiche tel quel. **Un précédent existe** : `EnrollmentRefusal` (`STUDENT_INACTIVE`, `CLASSROOM_FULL`…) avec `ENROLLMENT_REFUSAL_MESSAGE` | `apps/web/src/config/constants.ts`, `lib/rpc/handle.ts`, `packages/types/src/rpc.ts`, `services/enrollment/policy.ts`, `apps/desktop/src/lib/useApiData.ts` | B4 : renseigner `code` dans le contrat existant (pas de nouveau contrat) en généralisant le patron `EnrollmentRefusal`. B5 : `describeStudentOperationError(code, params)` côté desktop, avec repli sur le texte serveur pour les actions non migrées |
| A4 | Niveaux, séries, périodes | **Largement existants et paramétrables.** `Cycle`, `GradeLevel`, `Series` sont par école ; `AcademicYear` et `Term` (nom libre, dates) sont par année. Le desktop propose une structure de départ modifiable (Primaire CP1 à CM2, Collège 6e à 3e, Lycée 2nde à Tle) et un générateur de trimestres ou semestres. **Manquent** : la notion de sous-cycle (CP, CE, CM), les règles de passage, et les séries de départ A4, C, D (une `Series` est par école, non liée à un niveau) | `prisma/schemas/academic.prisma`, `desktop/src/lib/schoolStructure.ts`, `academicCalendar.ts` | B7 réduit : proposer A4, C, D comme séries de départ ; sous-cycle et règles de passage reportés en phase 4 (lot 8) |
| A5 | Type de mouvement et date d'entrée | `Enrollment` a `enrolledAt` (défaut maintenant, donc modifiable), `leftAt`, `isRepeater`, `status` (`ACTIVE`, `COMPLETED`, `TRANSFERRED`, `WITHDRAWN`) et `finalDecision`. **Pas de type d'entrée** (nouvelle inscription, transfert entrant, réadmission). `StudentExit` couvre les sorties seulement | `prisma/schemas/people.prisma`, `admission.prisma` | Le type d'entrée demande une **migration** (lot 4 ou 6) ; le plan disait « aucune migration » seulement pour le lot 3, ce qui reste vrai |
| A6 | Colonne classe à l'import | **Absente.** Le modèle CSV desktop est `lastName;firstName;sex;dateOfBirth;birthPlace`. Le serveur n'a pas non plus de matricule ni de tuteur dans la ligne | `desktop/src/lib/peopleLot2.ts`, `modules/import/policy.ts` | Confirme le lot 3 tel qu'écrit |
| A7 | Rapprochement des tuteurs | L'import appelle `createGuardianRecord` sans lien `GuardianStudent` (constat 8 du plan confirmé). Aucune recherche par téléphone ni nom | `modules/import/runImport.ts` | Confirme le lot 3 |
| A8 | Contacts du dossier | **Déjà en place :** `GuardianStudent` porte `isPrimary`, `isFinancialResponsible`, `canPickUp`, `hasLegalCustody`. **Manquent** : contact d'urgence avec ordre, et « vit avec ». `Contact` (téléphone, email, adresse) est lié à `User` par école | `prisma/schemas/people.prisma`, `tenant.prisma` | Lot 7 réduit : ajouter seulement l'urgence (avec ordre) et « vit avec », au lieu de refaire les indicateurs |
| A9 | Sorties, redoublement, passage | `StudentExitReason` : `TRANSFER`, `WITHDRAWAL`, `GRADUATION`, `EXCLUSION`, `OTHER`. `FinalDecision` : `PROMOTED`, `REPEAT`, `EXCLUDED`. `promoteClassroom` : `dryRun` vrai par défaut, une transaction, **idempotent** (un élève déjà inscrit sur l'année cible est ignoré), ne devine jamais une décision manquante. **Limites** : une seule classe cible pour les promus et une pour les redoublants par classe source, donc pas de série cible par élève ; aucun chemin pour diplômés ni dernière année ; pas de point de restauration | `modules/admission/promoteClassroom*.ts` | Le risque « relance du passage » est plus faible que prévu (idempotence). Lot 8 : série cible par élève, sortie des dernières années, point de restauration |
| A10 | Création de `Contact` | Pas de service `contact` dans `services/`. `Contact` est créé via les services de personne et de tuteur ; à localiser avant le lot 3 | `apps/web/src/services/` | À traiter en début de lot 3 |
| A11 | Lieu de naissance (ajouté) | Saisie directe : **100** (`services/student/validation.ts`). Import : **120** (`modules/import/policy.ts`) | idem | B8 : aligner la saisie directe sur 120 |

## Étape B : livrables (révisés après l'audit)

| # | Tâche | Détail | Statut |
| --- | --- | --- | --- |
| B1 | `FullScreenInfoDialogButton` | Enveloppe de `ReusableDialog` (A1) avec l'icône `info` existante ; contenu lu depuis un fichier de contenu séparé ; `aria-label` obligatoire — Fait : `FullScreenInfoDialogButton` dans `packages/ui/src/help.tsx` (enveloppe de `ReusableDialog`, `label` obligatoire, focus rendu au déclencheur). Contenu : `apps/desktop/src/content/studentHelp.ts` | Fait |
| B2 | Panneau latéral d'aide | Réutiliser `Drawer` (A2) ; ne créer qu'un enrobage d'aide si `Drawer` ne convient pas — Fait : `Drawer` conservé tel quel ; seul l'enrobage `HelpDrawerButton` est ajouté (bouton d'aide + focus rendu). Limite : `Drawer` est modal (fond cliquable pour fermer), donc adapté à la lecture, pas à une aide consultée en remplissant le formulaire | Fait |
| B3 | Popover d'aide courte | **À créer** dans `@epe/ui` (A2) : définition d'un champ ou d'un statut, fermeture par Échap — Fait : `Popover` et `HelpPopover` dans `@epe/ui` (Échap, clic à côté, focus rendu, `aria-expanded`) | Fait |
| B4 | Codes d'erreur stables | Renseigner `code` dans `RpcResult` (A3) en généralisant le patron `EnrollmentRefusal` ; commencer par import, inscription et élève — Fait : `AppError.reason` + `params` → `buildError` renvoie le code stable ; contrat partagé `packages/types/src/errors.ts`. Migrés : inscription, import, sortie, élève (validation et introuvable). `handleRpc` renvoie `NOT_FOUND`, `UNAUTHORIZED`, `BAD_REQUEST`, `SERVER` | Fait |
| B5 | `describeStudentOperationError` | Fonction pure desktop : code et paramètres vers une phrase ; repli sur le texte serveur pour une action non migrée ; dit si quelque chose a été écrit — Fait : `describeStudentOperationError` (`apps/desktop/src/lib/`), branchée dans `expectData` : tous les écrans qui l'utilisent affichent la phrase du catalogue | Fait |
| B6 | Fichier unique des messages | Catalogue du plan, réutilise `ENROLLMENT_REFUSAL_MESSAGE` comme point de départ — Fait : `studentErrorMessages.ts`, un code du contrat = une entrée (le type `Record` interdit un code sans phrase) | Fait |
| B7 | Séries de départ | Proposer A4, C, D dans la structure de départ du desktop (A4) ; sous-cycles et règles de passage reportés au lot 8 — Fait : `SERIES_PRESETS` (A4, C, D), `SeriesPanel` (ajout des séries de départ, série propre à l'école, suppression) et choix facultatif de la série à la création de classe | Fait |
| B8 | Lieu de naissance à 120 | Saisie directe (`services/student/validation.ts`) alignée sur l'import (A11) — Fait : `BIRTH_PLACE_MAX_LENGTH = 120` partagée par la saisie directe et l'import ; `maxLength` sur le champ du bureau | Fait |

## Tests prévus

| Fichier | Cas |
| --- | --- |
| `describeStudentOperationError.test.ts` (**fait, vert**) ; côté serveur `apps/web/tests/studentErrorCodes.test.ts` et `rpcHandler.test.ts` (**faits, verts**) | Chaque code du catalogue donne la bonne phrase ; code inconnu donne le message d'erreur imprévue avec code de référence ; le message dit si quelque chose a été écrit |
| Composants d'aide (`packages/ui/src/help.test.ts`, `apps/desktop/src/content/studentHelp.test.ts`) | Échap ferme le dialogue ; le focus revient au déclencheur ; le contenu vient du fichier de contenu — **faits, verts** |
| Paramètres (`classroomsLayout.test.ts`, `academicCalendar.test.ts`) | Un niveau ou une série ajoutés par l'école apparaissent partout sans modifier le code ; deux années ont des périodes différentes — **faits, verts** |

## Recette manuelle (validée le 2026-12-21)

- [x] 1. **Erreurs lisibles** (*Élèves → Dossiers / Import CSV / Candidatures / Sorties*) : provoquer les erreurs du catalogue dans un écran élève — la phrase est lisible et indique l'action à faire.
- [x] 2. **Aide plein écran** (*Élèves → Import CSV*, icône `i` à côté de « Choisir le type de données ») : ouvrir `FullScreenInfoDialogButton`, fermer par bouton et par Échap, vérifier que le focus revient sur l'icône.
- [x] 3. **Trimestres par année** (*Structure → Année*) : modifier les dates des trimestres d'une année — l'année suivante n'est pas affectée.
- [x] 4. **Séries paramétrables** (*Structure → Classes → Niveaux et séries*) : ajouter une série — elle est proposée dans « Créer une classe » sans modification du code.

## Décisions qui touchent cette phase

- Rien en dur : règles de passage, niveaux, séries, périodes, fenêtres d'examen.
- Aucune règle de passage n'est livrée par défaut.
- Lieu de naissance : 120 caractères partout.

## Journal de la phase

| Date | Événement | Reste à faire |
| --- | --- | --- |
| 2026-12-20 | Fichier créé ; dépôt non accessible dans la session de rédaction | Audit |
| 2026-12-20 | Audit A1 à A11 fait sur le dépôt cloné (commit `62e5b67`) ; livrables B réduits (dialogue, panneau et séries déjà là) | Coder B1 à B8, tests, recette |
| 2026-12-20 | B1 à B8 codés ; tests : desktop 93, ui 13, serveur (`studentErrorCodes`, `rpcHandler`, `studentPolicy`, `enrollmentPolicy`, `lot2PeopleRules`) verts, `tsc` propre sur web, desktop, ui et types | Recette manuelle (4 points) ; migrer les autres actions élève vers des codes (tuteurs, sorties) au fil des lots ; ajouter `params.written` côté serveur pour les écritures partielles |
| 2026-12-20 | Codes stables étendus : tuteurs, candidatures, admission, passage d'année ; `afterCommit` (`params.written`) sur les trois mutations d'inscription | Recette manuelle ; `afterCommit` sur les autres mutations au fil des lots |
| 2026-12-21 | Recette manuelle (4 points) et tests validés (dont branchement de `FullScreenInfoDialogButton` dans `ImportTab.tsx` avec `STUDENT_HELP['import.csv']`) ; clôture reportée dans `docs/passasion.md` | Phase 0 clôturée — suite : Phase 1 (`ELEVE.md`), `afterCommit` sur les autres mutations au fil des lots |
