# Phase 1 : Amorçage (Import élèves sûr et mature)

Plan : `docs/plans/ELEVE.md` · Progression générale : `docs/plans/ELEVE-progression.md`
Statut : **Terminée (Lots 1 à 3 codés, tests verts, build et Impeccable detect propres ; clôturée dans `docs/passasion.md`)**
Dernière mise à jour : 2026-12-21

## Objectif

Transformer l'import élèves d'un prototype aveugle en un vrai outil d'amorçage fiable et lisible : un parcours pas-à-pas clair, un aperçu tabulaire réel de ce qui va être créé avant toute écriture, la détection des colonnes inconnues et des doublons (actifs, anciens élèves, homonymes), la conservation du matricule, le rattachement du tuteur avec son téléphone, et la lecture d'une colonne Classe préparatoire (sans encore créer les inscriptions, réservées à la Phase 2).

## Fin quand

- Réimporter un fichier déjà appliqué ne crée **aucun doublon** (chaque ligne existante est refusée avec nom, matricule et action proposée).
- Aucune confirmation ne se fait « à l'aveugle » : l'utilisateur voit **le tableau des lignes lues** (et leur statut) avant d'écrire quoi que ce soit.
- Le parcours est un vrai pas-à-pas linéaire avec **une seule action primaire** visible par étape ; les brouillons `PREVIEW` ne polluent plus l'historique des imports.
- Un fichier du mauvais type (ex. `modele-guardians.csv`) ou avec des colonnes non reconnues est détecté explicitement à l'étape de correspondance des colonnes.
- Matricule fourni conservé, identifiant national facultatif et unique s'il est renseigné, tuteur principal créé/rapproché avec son `Contact` (téléphone) et son lien `GuardianStudent`.
- Tests unitaires verts et recette manuelle ci-dessous passée.

## Constats vérifiés sur le code avant démarrage (2026-12-21)

Vérifié sur le dépôt avant de coder la Phase 1 (dont résolution du point d'audit **A10** de la Phase 0) :

| # | Point vérifié | Constat observé dans le code | Fichier | Conséquence Phase 1 |
| --- | --- | --- | --- | --- |
| C1 | Création de `Contact` (**A10**) | Le modèle `Contact(schoolId, userId, phone?, email?, address?)` existe avec `@@unique([userId, schoolId])`, mais **aucun `services/contact`** n'existe et aucune mutation du dépôt n'écrit dans `Contact` (pas même `registerGuardian`). | `apps/web/prisma/schemas/tenant.prisma:249-263`, `apps/web/src/modules/guardian/manageGuardian.ts` | Créer une couche minimale `apps/web/src/services/contact/server.ts` (`upsertContactInTx`, `findContactsByPhoneInSchool`) — **zéro migration Prisma**. |
| C2 | `StudentInfo.nationalId` | `StudentInfo` existe avec `nationalId String?` et `@@unique([schoolId, nationalId])` (les `NULL` ne se heurtent pas en Postgres), mais **aucun `services/student-info`** n'existe encore. | `apps/web/prisma/schemas/people.prisma:90-114` | Créer une couche minimale `apps/web/src/services/student-info/server.ts` (`findNationalIdsInSchool`, `upsertStudentInfoInTx`) — **zéro migration Prisma**. |
| C3 | Retour de `previewImportBatch` | Ne renvoie que `{ ...batch, errors }` : **les lignes valides ne sont jamais renvoyées au client**, rendant impossible tout aperçu tabulaire vérifié côté serveur. | `apps/web/src/modules/import/runImport.ts:104-110` | Enrichir le retour avec `rows` (lignes normalisées, statut métier par ligne, correspondances détectées : doublon, ancien élève, homonyme, tuteur proche). |
| C4 | Brouillons `PREVIEW` dans l'historique | Chaque clic sur « Vérifier les données » crée un nouveau `ImportBatch` en `PREVIEW` sans remplacer le précédent ; `getImportBatchesAction` renvoie les `PREVIEW` mélangés dans l'historique avec des boutons `Appliquer / Annuler` en doublon de l'étape 3. | `apps/web/src/modules/import/runImport.ts:79-103`, `apps/desktop/src/screens/students/ImportTab.tsx:343-475` | Annuler/remplacer le brouillon précédent lors d'une nouvelle vérification (`replaceBatchId?`) et séparer strictement le brouillon courant de l'historique des lots terminés (`APPLIED` / `CANCELED`). |
| C5 | Aucun aperçu des données dans `ImportTab.tsx` | Au chargement fichier : seul un compteur « N lignes détectées » s'affiche (« Voir le contenu » bascule sur un `<textarea>` brut). Après vérification : seule la table d'erreurs existe. Les étapes 1, 2 et 3 restent empilées avec deux boutons primaires bleus simultanés. | `apps/desktop/src/screens/students/ImportTab.tsx:253-408` | Refondre `ImportTab.tsx` en pas-à-pas linéaire en 4 étapes avec tableau d'aperçu dès le chargement et après vérification. |
| C6 | Colonnes inconnues ignorées silencieusement | `parseCsvToRows` conserve les en-têtes inconnus dans l'objet ligne et `validateImportRows` les ignore : un `modele-guardians.csv` passe à `2/2 valides` en mode Élèves. | `apps/desktop/src/lib/peopleLot2.ts:127-166`, `apps/web/src/modules/import/policy.ts:89-121` | Étape dédiée de correspondance des colonnes (`buildColumnMapping`) qui signale toute colonne non reconnue et bloque si Nom ou Prénom n'est pas mappé. |
| C7 | Plafond de lignes | `previewImportBatchSchema` autorise `2000` lignes ; `ELEVE.md` fixe le plafond d'amorçage élèves à **500 lignes**. | `apps/web/src/services/import-batch/validation.ts:12` | Appliquer le plafond de 500 lignes pour `STUDENTS` avec code d'erreur stable (sans casser `GRADES`). |
| C8 | Lecture Excel (`.xlsx`) | Aucune bibliothèque de lecture Excel n'est installée dans `apps/desktop/package.json`. | `apps/desktop/package.json` | Prérequis à trancher avant de coder le Lot 3 (ex. ajout d'un parseur léger client-side `.xlsx` comme `read-excel-file`, ou lecteur minimal sans dépendance). |
| C9 | Schéma `ImportBatch` / `ImportRow` | `ImportRow.data` et `ImportRow.errors` sont en `Json`, `ImportRowStatus` a `VALID | ERROR | APPLIED | SKIPPED`. | `apps/web/prisma/schemas/import.prisma:8-72` | **Aucune migration Prisma** nécessaire pour toute la Phase 1. |

## Exigences UX (non négociables pour cette phase)

Issues de la revue réelle de `ImportTab.tsx` (2026-12-21) :

1. **UX1 — Aperçu tabulaire réel avant toute écriture** :
   - Dès le chargement d'un fichier (ou collage), afficher un tableau lisible des données détectées (en-têtes du fichier + premières lignes), jamais un `<textarea>` brut par défaut ni un simple compteur.
   - À l'étape *Aperçu & vérification*, afficher **toutes les lignes évaluées** dans un tableau structuré (Nom, Prénom, Matricule, Sexe, Naissance, Classe, Tuteur, Statut) avec filtres rapides (*Toutes / À créer / À décider / Erreurs*) et compteurs clairs.
2. **UX2 — Pas-à-pas linéaire à une seule action primaire** :
   - Remplacer les 3 sections empilées par un indicateur d'étape clair en 4 temps :
     1. **Fichier** (dépôt CSV/Excel ou collage, bouton secondaire « Télécharger le modèle », icône `i` plein écran avec exemple type issu de la même source).
     2. **Colonnes** (correspondance proposée par alias, mise en évidence des colonnes non reconnues/ignorées, validation que Nom et Prénom sont associés).
     3. **Aperçu & vérification** (tableau vérifié par le serveur, résolutions par ligne pour ancien élève / homonyme / tuteur proche, export CSV des erreurs, unique bouton primaire « Importer N élèves »).
     4. **Résultat** (bilan chiffré : créés, réadmis, ignorés ; bouton d'accès aux fiches « Sans classe » ; crochet prêt pour l'enchaînement Phase 2 si la colonne Classe était présente).
   - À chaque étape, **un seul bouton primaire** est visible ; le retour en arrière est discret et ne laisse jamais deux boutons d'action concurrents à l'écran.
3. **UX3 — Séparation stricte entre brouillon et historique** :
   - Relancer une vérification ou changer de fichier **remplace/annule** automatiquement le brouillon `PREVIEW` actif : plus d'empilement de lots « En attente ».
   - **Historique des imports** n'affiche que les lots terminés (`APPLIED`, `CANCELED`), rangés sous l'assistant (sans boutons `Appliquer / Annuler` concurrents).
   - Si un brouillon `PREVIEW` orphelin existe à l'ouverture de l'onglet (session interrompue), un bandeau discret en haut propose « Reprendre » ou « Abandonner ».
4. **UX4 — Zéro duplication silencieuse & garde-fous explicites** :
   - Deux imports identiques signalent chaque ligne existante avec son matricule et désactivent la confirmation si 0 ligne est applicable.
   - Style inchangé : formulaires à plat (pas d'effet card), `rounded-xs` au maximum, aucune phrase explicative permanente sous les titres (les explications longues vivent dans l'aide plein écran).

## Découpage en lots (Lots 1, 2 et 3)

Chaque lot est livrable, testable seul et laisse l'application utilisable.

### Lot 1 — Aide plein écran depuis une source unique

*Note : la Phase 0 a déjà retiré `EXPECTED_COLUMNS` et branché `FullScreenInfoDialogButton` avec `STUDENT_HELP['import.csv']`. Le Lot 1 rend l'exemple et le modèle CSV garantis identiques par construction.*

| Tâche | Détail | Fichiers |
| --- | --- | --- |
| 1.1 | Créer la fonction pure `buildImportExampleTable(csvTemplate)` : extrait les en-têtes, les lignes d'exemple et les marqueurs obligatoires depuis `csvTemplateFor('STUDENTS')`. | `apps/desktop/src/lib/importExampleTable.ts` + `.test.ts` |
| 1.2 | Créer `ImportExampleDialog.tsx` : utilise `ReusableDialog` plein écran (ou composition avec l'icône `info`), affiche le tableau d'exemple (2–3 lignes réalistes incluant la colonne Classe facultative), les règles de format (UTF-8, séparateur `;` ou `,`, CSV/Excel) et le bouton « Télécharger le modèle ». Fermeture par bouton et Échap, focus rendu au déclencheur. | `apps/desktop/src/screens/students/ImportExampleDialog.tsx` |
| 1.3 | Mettre à jour `ImportTab.tsx` pour ouvrir `ImportExampleDialog` au clic sur l'icône `i` (`aria-label="Voir un exemple de fichier"`). | `apps/desktop/src/screens/students/ImportTab.tsx` |

### Lot 2 — Import élèves uniquement + socle pas-à-pas UX (séparation brouillon / historique)

| Tâche | Détail | Fichiers |
| --- | --- | --- |
| 2.1 | Retirer le sélecteur Enseignants / Tuteurs de `ImportTab.tsx` (`kind` fixé à `'STUDENTS'`). Conserver `IMPORT_KIND_LABEL` complet dans `peopleLot2.ts` et ne pas toucher à l'enum serveur `ImportKind` pour que les anciens lots restent lisibles dans l'historique. | `apps/desktop/src/screens/students/ImportTab.tsx`, `apps/desktop/src/lib/peopleLot2.ts` |
| 2.2 | Créer la machine d'état pure de l'assistant (`importWizardState.ts`) : étapes `file → mapping → preview → done`, séparation stricte brouillon actif vs historique terminé (`APPLIED`/`CANCELED`), détection de brouillon orphelin à reprendre/abandonner. | `apps/desktop/src/lib/importWizardState.ts` + `.test.ts` |
| 2.3 | Permettre côté serveur d'annuler atomiquement un brouillon précédent `replaceBatchId?` lors de `previewImportBatch` afin d'éviter l'accumulation de lots `PREVIEW` en base. | `apps/web/src/services/import-batch/validation.ts`, `apps/web/src/modules/import/runImport.ts` |
| 2.4 | Refactorer `ImportTab.tsx` sur le pas-à-pas linéaire (une seule action primaire par étape, aperçu tabulaire immédiat au chargement du fichier, historique limité aux lots terminés). | `apps/desktop/src/screens/students/ImportTab.tsx` |

### Lot 3 — Correspondance des colonnes, matricule, colonne Classe, doublons (actifs / anciens / homonymes), tuteurs et Excel

#### Côté serveur (`apps/web/src/`)

| Tâche | Détail | Fichiers |
| --- | --- | --- |
| 3.1 | Créer les couches minimales `services/contact/server.ts` (`findContactsByPhoneInSchool`, `upsertContactInTx`) et `services/student-info/server.ts` (`findNationalIdsInSchool`, `upsertStudentInfoInTx`) dans le respect de *1 modèle = 1 service*. | `apps/web/src/services/contact/server.ts`, `apps/web/src/services/student-info/server.ts` |
| 3.2 | Créer `modules/import/studentDuplicates.ts` (fonctions pures) : `normalizePersonName` (sans accents, casse, tirets, espaces multiples), `buildStudentIdentityKey`, `findDuplicateStudentRows(rows, existingStudents)` distinguant : matricule existant (erreur), `nationalId` existant (erreur), doublon intra-fichier (erreur), élève **actif** identique (erreur), élève **sorti** identique (`FORMER_STUDENT` → réadmission proposée), homonyme sans date de naissance d'un côté (`HOMONYM` → décision explicite par ligne). Jumeaux (même nom + date, prénom différent) autorisés. | `apps/web/src/modules/import/studentDuplicates.ts` + tests |
| 3.3 | Créer `modules/import/guardianMatching.ts` (fonctions pures) : rapprochement par **téléphone + nom** normalisé ; même téléphone et même nom → réutilisation automatique ; même téléphone et nom différent → `GUARDIAN_MATCH` (confirmation explicite demandée, jamais de fusion silencieuse). | `apps/web/src/modules/import/guardianMatching.ts` + tests |
| 3.4 | Étendre `modules/import/policy.ts` : `NormalizedStudentRow` reçoit `matricule`, `nationalId`, `classroomName`, `guardianFirstName`, `guardianLastName`, `guardianPhone`, `guardianRelationship` ; téléphone obligatoire dès qu'un champ tuteur est renseigné ; lien reconnu (`FATHER/MOTHER/TUTOR/OTHER` + alias FR) ; plafond 500 lignes pour `STUDENTS` ; vérification de l'existence de `classroomName` dans l'année courante (avertissement/erreur claire si inconnue). | `apps/web/src/modules/import/policy.ts` + tests |
| 3.5 | Étendre `modules/import/runImport.ts` — **Aperçu** (`previewImportBatch`) : lire en une seule requête (avant transaction) les élèves existants (actifs + sortis avec date de sortie), les `nationalId`, les classes de l'année courante et les tuteurs/contacts de l'école ; appliquer `findDuplicateStudentRows` et `matchGuardians` ; renvoyer le détail **de toutes les lignes** (`rows`) au client pour affichage du tableau d'aperçu. | `apps/web/src/modules/import/runImport.ts` |
| 3.6 | Étendre `modules/import/runImport.ts` — **Application** (`applyImportBatch`) : accepter les décisions par ligne (`decisions`: `CREATE` / `READMIT` / `SKIP` / `REUSE_GUARDIAN` / `NEW_GUARDIAN`) ; **recalculer les doublons dans la transaction** (refus total avec code `IMPORT_STALE_PREVIEW` si l'état a changé entre-temps) ; garder le matricule fourni ou le générer (séquence tenant compte des matricules du lot) ; créer `StudentInfo` si `nationalId` fourni ; réadmettre si demandé (`status = ACTIVE`) ; créer/rapprocher `Guardian` + `Contact` (téléphone) + lien `GuardianStudent` (`isPrimary = true`) ; ne créer **aucune inscription** (renvoyer les `studentIds` groupés par `classroomName` pour préparer l'enchaînement Phase 2). | `apps/web/src/modules/import/runImport.ts`, `apps/web/src/services/import-batch/validation.ts` |

#### Côté desktop (`apps/desktop/src/`)

| Tâche | Détail | Fichiers |
| --- | --- | --- |
| 3.7 | Créer `lib/columnMapping.ts` (pur) : `buildColumnMapping(headers)` propose la correspondance par alias (FR/EN pour Nom, Prénom, Matricule, Sexe, Date/Lieu de naissance, Identifiant national, Classe, Tuteur nom/prénom/téléphone/lien), signale les colonnes inconnues et vérifie que les champs obligatoires sont mappés. | `apps/desktop/src/lib/columnMapping.ts` + `.test.ts` |
| 3.8 | Étendre `lib/peopleLot2.ts` : modèle CSV élèves mis à jour (avec Matricule, Classe, Tuteur), lecture des fichiers **Excel (`.xlsx`)** en plus du CSV via un parseur dédié, extraction des en-têtes bruts + lignes brutes avant mapping. | `apps/desktop/src/lib/peopleLot2.ts` + `.test.ts` |
| 3.9 | Étape 2 (**Colonnes**) et Étape 3 (**Aperçu & vérification**) dans `ImportTab.tsx` (découpés en sous-composants propres : `ImportMappingStep.tsx`, `ImportPreviewTable.tsx`, `ImportResultStep.tsx`) : affichage complet des lignes avec filtres de statut, sélecteurs de décision par ligne sur les cas `FORMER_STUDENT` / `HOMONYM` / `GUARDIAN_MATCH`, désactivation du bouton primaire tant qu'il reste une décision non tranchée ou 0 ligne applicable. | `apps/desktop/src/screens/students/ImportTab.tsx` + sous-composants |

## Codes d'erreur stables à ajouter (extension Phase 0)

À ajouter dans `packages/types/src/errors.ts` et `apps/desktop/src/lib/studentErrorMessages.ts` :

| Code | Signification | Phrase utilisateur cible |
| --- | --- | --- |
| `IMPORT_TOO_MANY_ROWS` | Plus de 500 élèves dans un lot | « Ce fichier contient {count} lignes ; l'import est limité à 500 élèves à la fois. Découpez le fichier. » |
| `IMPORT_STALE_PREVIEW` | Un élève/matricule/identifiant est apparu entre l'aperçu et la confirmation | « Les dossiers ont changé depuis la vérification. Rien n'a été modifié : relancez la vérification. » |
| `IMPORT_UNRESOLVED_DECISIONS` | Confirmation envoyée alors que des homonymes / anciens élèves / tuteurs proches ne sont pas tranchés | « {count} ligne(s) demandent encore votre choix avant de confirmer. » |

## Tests prévus

| Fichier | Cas clés |
| --- | --- |
| `apps/desktop/src/lib/importExampleTable.test.ts` | En-têtes, lignes d'exemple, marqueurs obligatoires, modèle vide |
| `apps/desktop/src/lib/importWizardState.test.ts` | Transitions `file → mapping → preview → done`, séparation brouillon/historique, reprise/abandon d'un brouillon |
| `apps/desktop/src/lib/columnMapping.test.ts` | Alias FR/EN reconnus, colonne inconnue signalée (`Profession` sur un fichier tuteurs), détection des champs obligatoires manquants |
| `apps/desktop/src/lib/peopleLot2.test.ts` | BOM UTF-8, `;` et `,`, nouveaux alias (matricule, classe, tuteur), lecture Excel `.xlsx` |
| `apps/web/tests/studentDuplicates.test.ts` | Normalisation (`MENSAH Ama` / `Mensah  AMA`, `Éloïse` / `Eloise`, `Jean-Pierre` / `Jean Pierre`), doublon actif, doublon intra-fichier, matricule existant, `nationalId` facultatif/unique, jumeaux autorisés, ancien élève sorti → réadmission, homonyme sans date → décision |
| `apps/web/tests/guardianMatching.test.ts` | Même téléphone + même nom → réutilisation ; même téléphone + nom différent → confirmation ; téléphone partagé en fratrie |
| `apps/web/tests/lot2PeopleRules.test.ts` | Matricule vide/trop long, tuteur sans téléphone refusé, lien inconnu refusé, classe inconnue signalée, plafond 500 lignes |
| `apps/desktop/src/lib/describeStudentOperationError.test.ts` | Nouveaux codes `IMPORT_TOO_MANY_ROWS`, `IMPORT_STALE_PREVIEW`, `IMPORT_UNRESOLVED_DECISIONS` |

## Recette manuelle

1. **Aide plein écran (Lot 1)** : cliquer l'icône `i` dans *Élèves → Import* — l'exemple plein écran correspond exactement au modèle CSV téléchargé, colonnes obligatoires marquées, fermeture par Échap avec retour du focus.
2. **Mauvais fichier détecté (Lots 2 & 3)** : charger un fichier contenant une colonne `Profession` (ex. ancien `modele-guardians.csv`) — l'étape *Colonnes* signale explicitement la colonne non reconnue au lieu de l'ignorer silencieusement.
3. **Aperçu tabulaire & pas-à-pas (Lots 2 & 3)** : charger un fichier Excel de 20 élèves (dont deux fratries partageant un tuteur) — les données sont visibles en tableau dès le chargement puis après vérification ; un seul bouton primaire est affiché par étape ; aucun brouillon `En attente` ne pollue l'historique ; après confirmation, 20 fiches « Sans classe » créées et 1 seul tuteur par fratrie avec son téléphone dans `Contact`.
4. **Réimport identique (Lot 3)** : réimporter le même fichier — les 20 lignes passent en erreur « Élève déjà présent (matricule …) », 0 ligne applicable, bouton d'import désactivé.
5. **Cas limites (Lot 3)** : ligne correspondant à un élève sorti → choix « Réadmettre / Ignorer » ; ligne homonyme sans date de naissance → choix explicite ; ligne avec matricule déjà utilisé → erreur explicite ; colonne Classe renseignée → affichée dans l'aperçu sans créer d'inscription.

## Points à trancher / prérequis avant le Lot 3

- **Bibliothèque Excel (`.xlsx`) dans `apps/desktop`** : résolu sans dépendance externe via `apps/desktop/src/lib/xlsxReader.ts` (ZIP + `DecompressionStream('deflate-raw')` natif WebView2/Chromium/Bun, testé sur `sharedStrings`, `inlineStr` et dates numériques Excel).
- **Décision sur l'ancien lot 5 (import enseignants)** : confirmé retiré du plan `ELEVE` (voir `ELEVE-progression.md`).

## Journal de la phase

| Date | Événement | Reste à faire |
| --- | --- | --- |
| 2026-12-21 | Création du plan détaillé de la Phase 1 après clôture de la Phase 0 : audit pré-démarrage C1–C9 (dont résolution de A10 sur `Contact` et `StudentInfo`) + intégration des exigences UX (UX1–UX4) issues du retour sur `ImportTab.tsx` | Lancer le Lot 1, puis le Lot 2, puis le Lot 3 (après choix du parseur `.xlsx`) |
| 2026-12-21 | Lots 1, 2 et 3 codés avec le workflow UX Impeccable (Operate mode + `craft-floor` + `detect` = 0 alerte) : `ImportExampleDialog` sur source unique, pas-à-pas 4 étapes, aperçu tabulaire immédiat + vérifié, séparation brouillon/historique (`replaceBatchId`), lecteur `.xlsx` sans dépendance, mapping colonnes (`columnMapping`), doublons/anciens élèves/homonymes (`studentDuplicates`), rapprochement tuteurs + `Contact` (`guardianMatching`, `services/contact/server.ts`), `StudentInfo.nationalId` (`services/student-info/server.ts`), recalcul transactionnel (`IMPORT_STALE_PREVIEW`, `IMPORT_UNRESOLVED_DECISIONS`, `IMPORT_TOO_MANY_ROWS`). Tests verts (desktop 108, serveur 14 + `studentErrorCodes`/`rpcHandler`), `tsc` et `vite build` verts, `generate:naming` vert. | Recette manuelle (5 points) |
| 2026-12-21 | Phase 1 clôturée et reportée dans `docs/passasion.md` ; passage à la Phase 2 (`ELEVE-phase-2.md`) | Aucune (recette manuelle à rejouer conjointement avec la Phase 2) |
