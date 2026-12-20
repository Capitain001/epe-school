Je commence par lire le plan d'origine pour pouvoir produire la version révisée.

Le plan révisé est ci-dessous, en texte et sans artefact. Je suis parti du fichier d'origine (316 lignes) et j'y ai intégré la liste de modifications validée, ainsi que les neuf ajouts issus de l'observation des écrans. Les passages **(révisé)** et **(nouveau)** sont signalés. Les lots 1, 2 et 5 sont inchangés, sauf une précision de cohérence au lot 1 (voir Lots de travail). Je n'ai pas accès au dépôt : les points marqués « à auditer » n'ont pas été vérifiés dans le code.

---

# Plan : import d'amorçage et inscription des élèves (révision 2)

Dec 20, 2026 · @Auguste

## Décisions actées et principes

L'import sert uniquement à reprendre l'existant d'une école ; chaque donnée a une seule source de vérité, et l'inscription en classe est une action à part.

| # | Décision | Conséquence directe |
| --- | --- | --- |
| 1 | L'import élèves est conservé pour l'amorçage **(révisé)** | Il crée des fiches élèves, rien d'autre. Les nouveaux élèves de l'année passent par Candidatures, ou par « Nouvel élève » qui applique les mêmes contrôles de doublons et propose d'inscrire tout de suite |
| 2 | L'inscription en classe n'est pas dans la même action que l'import **(révisé)** | Deux étapes distinctes, mais enchaînées : une colonne « Classe » facultative alimente l'aperçu d'inscription en lot, regroupé par classe. L'inscription reste une action séparée, confirmée à part |
| 3 | L'import enseignants quitte l'écran Élèves | Une donnée enseignant n'a qu'un seul point d'entrée, l'écran Enseignants |
| 4 | Les exports (bulletins, emploi du temps, fiche élève, **liste de candidats aux examens**) ne sont jamais ré-importables **(révisé)** | Ils ont une source et un historique : aucun chemin de retour dans l'application |
| 5 | Règle d'aide à trois niveaux **(révisé)** | Popover : définition courte d'un champ ou d'un statut. Panneau latéral : règles consultées en agissant. Plein écran : contenu autonome lu avant d'agir. Une information critique n'est jamais cachée derrière une icône |
| 6 | Rien en dur **(nouveau)** | Règles de passage, niveaux, séries, périodes et fenêtres d'examen sont des données paramétrables par école et par année. Le Togo fournit des valeurs de départ modifiables |
| 7 | Tout mouvement est typé et daté **(nouveau)** | Entrée, transfert, sortie, réadmission, redoublement, passage : chacun est un mouvement avec type, date et motif. Rien n'est écrasé, l'historique est conservé |

### Principes qui en découlent

- **Une donnée, une source.** Un élève naît d'une candidature admise, de l'amorçage ou de la saisie directe contrôlée ; jamais deux fois pour la même personne.
- **Rejouer un fichier ne duplique rien.** L'import détecte les élèves déjà présents.
- **Vérifier avant d'écrire.** Aperçu, puis application atomique.
- **Chaque action a un seul effet.** Importer crée des fiches ; inscrire crée des inscriptions ; admettre passe par les candidatures.
- **Une opération irréversible a un garde-fou.** Le passage d'année demande une sauvegarde ou un point de restauration, et une protection contre la relance (**nouveau**).
- **L'écran guide.** Un prérequis manquant (aucune classe pour l'année, par exemple) est détecté et expliqué (**nouveau**).

## État actuel du code

L'import crée toujours de nouvelles personnes sans jamais détecter un doublon, et ne rattache ni classe ni tuteur : relire le même fichier duplique l'école. Constats lus dans `origin/main` (commit `8a47d6a`).

| # | Constat | Où | Conséquence |
| --- | --- | --- | --- |
| 1 | Chaque ligne élève crée une nouvelle personne et un nouveau dossier, sans chercher un élève existant | `modules/import/runImport.ts` (`createPerson`, `createStudentRecord`) | Rejouer un fichier duplique tous les élèves |
| 2 | Le matricule est généré : année du jour de l'import + séquence sur 4 chiffres. Aucune colonne matricule | `runImport.ts`, `services/student/policy.ts` | Un élève de l'ancien système perd son matricule d'origine |
| 3 | Le fichier ne porte que nom, prénom, sexe, date et lieu de naissance | `modules/import/policy.ts` | Pas de matricule, pas de classe, pas de contact, pas de tuteur |
| 4 | L'import ne crée aucune inscription | `runImport.ts` | Les élèves importés sont « Sans classe » (le filtre existe déjà) |
| 5 | L'inscription se fait un élève à la fois ; elle ne crée pas les frais | `createEnrollmentAction`, `enrollment.mutations.ts` | Inscrire 200 élèves = 200 gestes, sans frais |
| 6 | L'admission d'un candidat crée en une transaction personne, dossier, inscription et frais, puis lie `Applicant.studentId` | `modules/admission/admitApplicant.ts` | Référence propre ; l'import la contourne |
| 7 | La réinscription en lot existe, avec aperçu sans écriture (`dryRun`) | `modules/admission/promoteClassroom.ts` | Modèle à suivre pour l'inscription en lot |
| 8 | L'import tuteurs crée un tuteur sans lien avec un élève et sans contact | `runImport.ts` (`createGuardianRecord`, aucun `GuardianStudent`) | Tuteurs orphelins |
| 9 | L'import enseignants est dans l'onglet « Import CSV » de l'écran Élèves | `screens/students/ImportTab.tsx`, `lib/peopleLot2.ts` | Contraire à la décision 3 |
| 10 | Troisième chemin de création d'un élève : « Nouvel élève » (`createStudentAction`), sans candidature ni inscription | `StudentsScreen.tsx`, `services/student` | Trois entrées pour une donnée. Ce n'est pas un défaut en soi : il faut les mêmes contrôles de doublons et la proposition d'inscrire tout de suite **(révisé)** |
| 11 | Le serveur accepte un type d'import `GRADES` que le desktop n'expose pas | `previewImportBatch`, `peopleLot2.ts` | À trancher à l'adaptation EPE |
| 12 | La ligne 236 de `ImportTab.tsx` affiche la liste `EXPECTED_COLUMNS` (ligne 42) | `ImportTab.tsx` | À remplacer par un exemple type |

### Points à auditer dans le dépôt (nouveau, non vérifiés)

- Existence d'un type de mouvement et d'une date d'entrée modifiable sur l'inscription.
- Existence d'une colonne ou d'un champ « classe » dans le flux d'import.
- Rapprochement des tuteurs : par téléphone seul aujourd'hui, à passer en téléphone + nom.
- Contacts du dossier : responsable légal, contact d'urgence (ordre), autorisé à récupérer, « vit avec ».
- Motifs de sortie, gestion du redoublement et de la série cible dans `promoteClassroom`.
- Présence d'un modèle de niveaux, séries et périodes paramétrables par école et par année.
- Service dédié à `Contact` (création à localiser).

### Résultats de l'audit (phase 0, 2026-12-20, commit `62e5b67`)

Détail dans `ELEVE-phase-0.md`. Ce qui change le plan :

- **Déjà en place** : dialogue plein écran (`ReusableDialog`), panneau (`Drawer`), niveaux, séries et trimestres paramétrables, indicateurs de tuteur (`isPrimary`, `isFinancialResponsible`, `canPickUp`, `hasLegalCustody`), sorties typées (`StudentExit`), `finalDecision` et `isRepeater` sur l'inscription, passage idempotent avec `dryRun`.
- **Manquants** : popover ; codes d'erreur stables (le champ `code?` du contrat RPC existe mais n'est jamais renseigné) ; type d'entrée de l'inscription (**migration** nécessaire) ; contact d'urgence avec ordre et « vit avec » ; sous-cycle (CP, CE, CM) ; règles de passage ; série cible par élève dans `promoteClassroom` ; sortie des dernières années ; point de restauration.
- **Lot 7** : ne refait pas les indicateurs de tuteur, ajoute seulement l'urgence et « vit avec ».
- **Lot 8** : l'idempotence du passage existe, le risque de relance est donc moindre ; le travail porte sur la série cible, les dernières années et la restauration.
- **Lieu de naissance** : saisie directe à aligner de 100 à 120.

### Ce qui est déjà bon et reste

- Import en deux temps : aperçu sans écriture, puis application atomique ou annulation (`ImportBatch`, `ImportRow`).
- Export CSV des erreurs d'import et historique des lots.
- Unicité en base : matricule unique par école, identifiant national unique par école (`StudentInfo.nationalId`), à rendre **facultatif et unique seulement s'il est renseigné** (révisé).
- Tests existants : `peopleLot2.test.ts`, `lot2PeopleRules.test.ts`, `enrollmentPolicy.test.ts`.

## Parcours cible : amorçage puis inscription, deux actions enchaînées

```
Fichier (CSV ou Excel)
  → Téléversement
  → Correspondance des colonnes          (nouveau)
  → Validation / aperçu sans écriture
       ├─ doublon avec un élève actif      → ligne en erreur
       ├─ doublon avec un ancien élève     → proposer « Réadmettre »   (nouveau)
       ├─ homonyme sans date               → décision explicite par ligne (nouveau)
       └─ ligne valide
  → Application atomique : fiches « Sans classe »
  → [colonne Classe présente ?]
       ├─ oui → aperçu d'inscription en lot regroupé par classe   (nouveau)
       └─ non → liste « Sans classe », sélection, choix de la classe
  → Aperçu (capacité, refus, frais optionnels)
  → Confirmation : tout ou rien
```

Dans les deux cas, rien n'est écrit tant que tout ne passe pas. La saisie « Nouvel élève » rejoint le même flux à l'étape des contrôles de doublons.

## Périmètre : toute la partie élèves

L'import et l'inscription ne sont que deux maillons du cycle de vie d'un élève. Les projets matures ([openSIS](https://help.opensis.com/portal/en/kb/articles/student-information-terms), [Gibbon](https://docs.gibbonedu.org/user-guides/general/student-profile), [OpenEduCat](https://newdoc.openeducat.org/features/core/students/), côté français le [dossier de l'élève](https://www.ih2ef.gouv.fr/dossier-de-leleve) et SIECLE) couvrent tous les maillons ci-dessous. On ne réinvente aucun besoin administratif : on aligne chaque maillon sur eux.

| Maillon | Pratique des projets matures | État dans epe-school | Phase |
| --- | --- | --- | --- |
| Candidature et admission | Parcours prospect, candidat, élève ; case « déjà élève » pour lier à une fiche existante | Existe (`Applicant`, `admitApplicant`) ; lien vers un élève existant à vérifier | À conserver |
| Amorçage de la base | Import CSV ou Excel : téléversement, correspondance des colonnes, validation, envoi | Existe, à corriger (doublons, matricule, tuteurs, correspondance) | 1 |
| Inscription annuelle en classe | Action distincte, historique par année, type de mouvement, date d'entrée modifiable | Existe à l'unité ; lot à créer | 2 |
| Fiche élève | En-tête fixe (identité, statut), boutons à compteurs, sections séparées | À auditer section par section | 3 |
| Famille et contacts | Lien avec indicateurs : responsable légal, urgence (ordre), autorisé à récupérer, vit avec | `Guardian` et `GuardianStudent` existent ; indicateurs à ajouter | 3 |
| Pièces et autorisations | Liste de pièces à fournir ; autorisations (adresse, droit à l'image, sorties, assurance) | Non traité | 5 |
| Mouvements et sorties | Date, motif précis, école suivante facultative, historique, réadmission | Onglet Sorties existe ; motifs et type à aligner | 4 |
| Fin d'année | Réinscrire, faire passer, faire redoubler, sortir, en une opération guidée en trois étapes | `promoteClassroom` existe ; redoublement, série cible et garde anti-relance à ajouter | 4 |
| Documents et exports | Certificat de scolarité, fiche élève, bulletins : générés, lecture seule | Rien de réimportable | 5 |
| Confidentialité et conservation | Dossier confidentiel ; conservation configurable | Non traité | 5 |
| Liste et recherche | Filtres, sélection, actions en lot, recherche rapide globale, vues de cycle de vie | Filtre « Sans classe » existe | 6 |
| Examens et rapports | Liste de candidats exportée ; effectifs par classe, sexe, redoublants | Non traité | 7 |

### Ce que la recherche apporte

**Pratiques des projets matures**

- **Historique, jamais d'écrasement** : openSIS garde pour chaque élève entrées, transferts, sorties et réinscriptions avec date et motif ; SIECLE garde l'historique de scolarité.
- **Date d'entrée réelle** : le guide SIECLE rappelle que la date par défaut est celle de la rentrée et doit être corrigée. La date de sortie se saisit le jour où la fin de scolarité est constatée, avec un motif précis.
- **Passage d'année irréversible en pratique** : dans Gibbon, seule une sauvegarde permet d'annuler ; dans Aspen, relancer crée des doublons. D'où l'aperçu sans écriture, la garde anti-relance et le point de restauration.
- **Préparation en amont** : redoublement ou non-retour décidés avant le passage ; classe suivante définie sur chaque classe (Gibbon) ; indicateur par élève (openSIS).
- **Contacts** : un lien avec des indicateurs séparés (Infinite Campus, PowerSchool, SIECLE). Un seul tuteur principal suffit pour l'amorçage, le schéma ne doit pas l'enfermer.
- **Identité d'un adulte fragile** : SIECLE a une procédure de suppression des doublons de responsables. Un téléphone peut être partagé dans une famille (inférence) : rapprochement par téléphone et nom, avec confirmation.
- **Ancien élève qui revient** : seuls les élèves sans date de sortie sont traités en doublon ; sinon, proposer « réadmettre ».
- **Inscription et frais sont liés** : frais de première inscription une fois, réinscription annuelle, pas de réinscription avec une dette (règlement d'école, source indicative). À l'amorçage, générer des frais à l'aveugle serait faux ; à la rentrée, ne pas les proposer serait une lacune.
- **Actions en lot** : [trois règles NN/g](https://www.nngroup.com/videos/bulk-actions-design-guidelines/) ; [SAP Fiori](https://www.sap.com/design-system/fiori-design-web/v1-139/foundations/best-practices/global-patterns/messaging/processing-multiple-items) ajoute le résumé « X sur Y traités », une ligne par refus, la sélection conservée.
- **Dossier confidentiel** : il appartient à l'établissement, n'est pas remis à la famille et suit l'élève s'il change d'établissement.

**Cadre togolais**

- **Cycles** : primaire de six ans en trois sous-cycles (CP, CE, CM), collège de quatre ans (6e à 3e), lycée de trois ans. Séries générales A4, C et D ; la seconde regroupe « C & D » et la différenciation vient en première. La structure bouge (les « Classes-Métiers » apparaissent en 2026) : tout est paramétrable.
- **Calendrier** : trois trimestres, dates fixées chaque année par décision ministérielle (40 semaines en 2026-2027). Le premier trimestre se termine le 23 décembre 2026 ; les grandes vacances débutent le 16 juillet 2027. Une école qui adopte l'outil maintenant le fait en cours d'année : l'amorçage avec élèves déjà en classe est le cas normal.
- **Redoublement** : fréquent (21,5 % au primaire, 22 % au collège, 35 % au lycée en 2011). Les règles de passage n'ont pas été confirmées par une source officielle ; elles sont un paramètre de l'école, sans valeur livrée par défaut.
- **Identifiant national** : aucun identifiant national d'élève trouvé. `nationalId` reste facultatif et distinct du matricule de l'école.
- **Pièces et état civil** : des enfants n'ont pas d'acte de naissance. La liste de pièces est « à fournir » et non bloquante. La date de naissance peut être approximative, ce qui touche la détection de doublons.
- **Examens** : l'État saisit sur ses plateformes ; l'application produit la liste des candidats. Inscriptions CEPD et BEPC du 22 octobre au 31 décembre 2026, BAC I du 20 octobre au 19 décembre 2026. Épreuves 2027 : BAC I 24 au 28 mai, CEPD 8 au 10 juin, BEPC 15 au 17 juin, BAC II 21 au 25 juin. La plateforme du BAC II et les champs exacts de saisie ne sont pas vérifiés, sans effet sur la conception (c'est un export).
- **Remontées de données** : le ministère collecte les effectifs (EduTrac). Il faut des effectifs par classe, sexe et redoublants, avec exports souples.

**Limite de la recherche** : aucune référence ouverte mature pour les écoles privées francophones d'Afrique ; les sources viennent d'éditeurs et de règlements d'école, donc indicatives. L'observation des écrans a porté sur OpenEduCat, Gibbon et la documentation d'ERPNext ; openSIS n'a été lu qu'en texte.

## Ergonomie : un écran calme, l'aide au bon niveau

Principe : un écran de gestion montre des données et des actions, pas des paragraphes. Une explication secondaire sort de l'écran, au niveau adapté à son usage. Une information critique reste visible là où se prend la décision.

### Les trois niveaux d'aide (révisé)

| Niveau | Quand | Exemples |
| --- | --- | --- |
| Popover | Définition courte d'un champ ou d'un statut | Signification d'une pastille de statut ; format d'un champ |
| Panneau latéral | Règles consultées pendant qu'on agit | Règles de l'inscription en lot (capacité, refus) ; motifs de refus |
| Plein écran | Contenu autonome, lu avant d'agir | Exemple type de fichier ; explication du passage d'année ; confidentialité (qui voit la santé et les notes) |
| Aucun (visible sur l'écran) | Conséquence critique ou irréversible | Récapitulatif chiffré avant le passage d'année : N promus, N redoublants, N sortis |

### Où va quoi

| Où | Sur l'écran | Aide associée |
| --- | --- | --- |
| Import | Choix du fichier, correspondance des colonnes, aperçu, bouton | Plein écran : exemple type de fichier, règles de doublons, règle du matricule |
| Inscription en lot | Classe cible, effectif restant, frais (option), bouton | Panneau latéral : tout ou rien, capacité, élèves déjà inscrits |
| Statut d'un élève | Pastille du statut | Popover : signification et ce qu'il permet |
| Passage de fin d'année | Étapes, compteurs, conséquences chiffrées | Plein écran seulement pour l'explication générale ; l'irréversible reste à l'écran |
| Fiche élève | Sections et champs | Plein écran : qui voit la santé et les notes, pourquoi |

### Règles de mise en œuvre

- Un composant unique `FullScreenInfoDialogButton` (icône info + `ReusableDialog` plein écran), plus un panneau latéral et un popover réutilisables ; le contenu de chaque aide vit dans un fichier séparé (par exemple `importHelpContent.ts`), pas dans le JSX.
- Le plein écran se ferme par un bouton et par Échap, et rend le focus au déclencheur (**nouveau**).
- Pas de phrase d'explication permanente sous un titre ou un champ.
- Un seul endroit par donnée : on corrige un élève dans sa fiche, jamais par un second import.
- Style inchangé : sobre, formulaires à plat, `rounded-xs` au maximum.

### Structure des écrans (nouveau, d'après l'observation d'OpenEduCat, Gibbon et ERPNext)

**Fiche élève.** En-tête fixe avec identité et statut ; boutons à compteurs vers inscriptions, tuteurs, frais et documents ; sections séparées (identité, famille et contacts, urgence, santé, notes, documents) ; carte « inscription en cours » (école, année, date effective, type, niveau) avec historique dépliable. Santé et notes sont visibles selon la permission.

**Accès rapide.** Recherche rapide globale dans l'en-tête (saisie prédictive) ; le nom d'un élève est un lien partout dans l'application.

**Liste.** Cases à cocher, « tout sélectionner », barre d'actions contextuelle à la sélection. Vues du cycle de vie (Nouveaux, Sans classe, Sortis) comme filtres enregistrés de la même liste, filtrables par année et par motif.

**Inscription en lot unifiée.** Un seul flux sert à l'amorçage et à la réinscription : source (« Sans classe » ou classe de l'année précédente) → élagage de la liste → classe cible → aperçu → application. La capacité et les frais sont visibles sur l'écran.

**Import.** Étapes : téléversement, correspondance des colonnes, validation, envoi. Le lien vers un élève existant est proposé en cas de doublon ou de candidature.

**Sortie.** Formulaire court : date de dernière présence, motif, école suivante facultative, notification. Historique conservé, réadmission possible.

**Passage d'année en trois étapes.** (1) Avertissement avec sauvegarde ou point de restauration ; (2) options dont chacune dit son effet précis ; (3) exécution avec retour affiché par action. La préparation se fait en amont (classe suivante par classe, décision par élève).

**Prérequis et démarrage.** L'écran détecte un prérequis manquant (aucune classe pour l'année, par exemple) et guide. Une liste de contrôle de démarrage indique l'ordre : année, classes, import, inscription.

## Erreurs lisibles par l'utilisateur

Plus aucun « Erreur interne — réessayez » seul. Chaque erreur dit ce qui s'est passé, pourquoi, et quoi faire. Le serveur renvoie un code stable et des paramètres ; une fonction pure du bureau (`describeStudentOperationError`) les transforme en phrase. Les messages vivent dans un seul fichier, testable.

| Situation | Message affiché | Action proposée |
| --- | --- | --- |
| Doublon dans la base | « MENSAH Ama, née le 12/03/2012, existe déjà (matricule 2026-0042). » | Retirer la ligne ou ouvrir la fiche |
| Doublon dans le fichier | « Lignes 4 et 9 : même élève. » | Retirer l'une des deux |
| Ancien élève trouvé **(nouveau)** | « MENSAH Ama est sortie de l'école le 30/06/2025. » | Réadmettre, ou retirer la ligne |
| Homonyme à trancher **(nouveau)** | « Ligne 12 : un élève du même nom existe, sans date de naissance pour les départager. » | Choisir pour cette ligne : même élève ou autre élève |
| Tuteur proche à confirmer **(nouveau)** | « Le téléphone 90 00 00 00 est déjà lié à Kossi Agbo ; la ligne indique Koffi Agbo. » | Confirmer le même tuteur, ou en créer un nouveau |
| Pièce manquante, non bloquant **(nouveau)** | « Acte de naissance non fourni. L'inscription est possible. » | Ajouter la pièce plus tard |
| Dossier incomplet pour l'examen **(nouveau)** | « 3 candidats sans lieu de naissance. » | Corriger dans la fiche élève |
| Date invalide | « Ligne 7 : la date « 31/02/2012 » n'existe pas. Format attendu : 31/01/2012. » | Corriger le fichier |
| Colonne inconnue | « La colonne « Lieu » n'est pas reconnue. Vouliez-vous « Lieu de naissance » ? » | Faire correspondre à l'étape dédiée (révisé) |
| Classe pleine | « La classe 6e A accepte 30 élèves ; il manque 3 places. » | Choisir une autre classe ou retirer 3 élèves |
| Élève déjà inscrit | « Kofi est déjà inscrit en 6e B cette année. » | Retirer de la sélection |
| Élève inactif | « Kofi est sorti de l'école et ne peut pas être inscrit. » | Retirer, ou réadmettre |
| Erreur imprévue | « Quelque chose s'est mal passé de notre côté. Rien n'a été modifié. » plus un code court | Réessayer, puis communiquer le code |

Règles : les erreurs de ligne sont groupées dans un résumé (X sur Y valides, une ligne par problème), jamais en cascade ; le message dit toujours si quelque chose a été écrit ; le détail technique va dans les journaux.

## Phases de livraison

Chaque phase est livrable séparément et se termine par des tests verts et une recette courte. Les lots plus bas détaillent les phases 1 et 2 ; les phases 3, 4, 5 et 7 seront détaillées après l'audit du dépôt.

| Phase | Objectif | Livrables principaux | Dépend de | Fin quand |
| --- | --- | --- | --- | --- |
| 0. Socle | Aides à trois niveaux, erreurs lisibles, paramètres | Composants d'aide, `describeStudentOperationError`, codes d'erreur stables, modèle paramétrable (niveaux, séries, périodes) | Rien | Plus aucune erreur sans explication dans les écrans élèves |
| 1. Amorçage | Import élèves sûr | Lots 1 à 3 : exemple, correspondance des colonnes, matricule, doublons, ancien élève, tuteurs, colonne Classe | Phase 0 | Réimporter un fichier ne crée aucun doublon |
| 2. Inscription | Inscrire en lot, à part | Lot 4 : flux unifié, type et date d'entrée, capacité, frais optionnels | Phase 1 | 15 inscrits sur 15 places, aucun double |
| 3. Fiche élève | Fiche complète en sections | Lot 7 : en-tête et compteurs, contacts avec indicateurs, carte d'inscription, santé et notes avec permission | Phase 0 | Chaque section a une source unique |
| 4. Cycle de vie | Mouvements, sorties, fin d'année | Lots 6 et 8 : mouvements typés, formulaire de sortie, réadmission, règles de passage paramétrables, redoublement, série cible, garde anti-relance | Phases 2 et 3 | Un passage de fin d'année se fait sans saisie à l'unité |
| 5. Documents et conservation | Exports, pièces, autorisations, confidentialité | Certificat de scolarité, fiche élève, liste de pièces non bloquante, autorisations, conservation configurable | Phase 3 et stockage de fichiers | Aucun export n'est réimportable |
| 6. Liste et recherche | Retrouver et agir vite | Recherche globale, noms cliquables, vues de cycle de vie, sélection conservée | Phase 2 | Tout se fait depuis la liste |
| 7. Examens et rapports | Listes officielles et effectifs | Lot 9 : export des candidats (CM2, 3e, 1ère, Terminale) avec dossiers incomplets signalés ; effectifs par classe, sexe, redoublants | Phases 3 et 4 | Une liste de candidats se produit sans ressaisie |

**Ordre** : 0 d'abord ; 1 puis 2 ; 3 en parallèle de 1 et 2 ; 4 après 2 et 3 ; 5 et 6 ensuite ; 7 en dernier.

**Calendrier (Togo)** : la phase 4 doit être prête avant juillet 2027 (fin d'année scolaire), la phase 7 avant octobre 2027 (ouverture des inscriptions aux examens). Une école qui adopte l'outil en décembre 2026 ne l'utilisera pas pour la session d'examens en cours.

## Règles métier

L'amorçage crée des fiches uniques rattachées à leur tuteur ; l'inscription est un second geste, vérifié avant d'être appliqué. Tout ce qui suit est une proposition à valider avant le code.

### Fichier d'import des élèves (révisé)

Formats acceptés : **CSV et Excel**. Chaque fichier passe par l'étape de correspondance des colonnes : les alias d'en-têtes proposent une correspondance, l'utilisateur la confirme ou la corrige, et les colonnes non reconnues sont signalées.

| Colonne | Obligatoire | Règle |
| --- | --- | --- |
| Nom | oui | Texte, 100 caractères max |
| Prénom | oui | Texte, 100 caractères max |
| Matricule | non | Conservé tel quel s'il est fourni, généré sinon ; unique dans l'école |
| Sexe | non | M ou F |
| Date de naissance | non, recommandée | AAAA-MM-JJ ; sert à détecter les doublons ; peut être approximative |
| Lieu de naissance | non | Texte, 120 caractères max (la saisie directe en accepte 100 : à aligner) |
| Identifiant national | non | Unique dans l'école seulement s'il est renseigné |
| **Classe (nouveau)** | non | Nom d'une classe existante de l'année ; alimente l'aperçu d'inscription en lot, rien n'est inscrit à l'import |
| Tuteur : nom, prénom, téléphone, lien | non | Un tuteur principal par ligne ; téléphone obligatoire dès qu'un tuteur est renseigné ; lien = père, mère, tuteur ou autre |

L'import ne crée aucune inscription : la colonne Classe ne sert qu'à préparer l'aperçu qui suit.

### Détection des doublons (révisé)

L'amorçage ne modifie jamais un élève existant. La comparaison ignore accents, majuscules, tirets et espaces multiples ; les élèves existants sont lus en une seule requête.

| Cas | Résultat | Message affiché |
| --- | --- | --- |
| Matricule fourni déjà utilisé | Ligne en erreur | Matricule déjà utilisé par NOM Prénom |
| Même nom, prénom et date qu'un élève **actif** | Ligne en erreur | Élève déjà présent (matricule indiqué) |
| Même nom, prénom et date qu'un élève **sorti** | Proposition | Ancien élève trouvé : réadmettre ou retirer |
| Même clé deux fois dans le fichier | Seconde ligne en erreur | Doublon de la ligne N |
| Même nom et prénom, date absente d'un côté | Avertissement, décision explicite par ligne | Homonyme possible : même élève ou autre élève |
| Identifiant national renseigné déjà utilisé | Ligne en erreur | Identifiant déjà utilisé par NOM Prénom |

Les jumeaux (même nom et date, prénoms différents) ne sont pas un doublon. Une date approximative est signalée, car elle fausse la comparaison.

### Matricule

Un matricule fourni est gardé ; sinon il est généré (année du jour + 4 chiffres). La séquence tient compte des matricules importés dans le même lot ; le dernier matricule reste lu avant la transaction (PGlite n'a qu'une connexion).

### Tuteurs et contacts (révisé)

- Rapprochement par **téléphone et nom**. Téléphone connu avec nom proche : proposer de réutiliser avec confirmation, jamais de fusion silencieuse.
- Sinon le tuteur est créé (personne, profil, contact) puis lié à l'élève ; ce premier tuteur est le contact principal.
- Le lien porte des indicateurs séparés : responsable légal, contact d'urgence (avec ordre), autorisé à récupérer, vit avec. **L'import ne remplit que le contact principal** ; le reste se complète dans la fiche.
- L'import « Tuteurs » seul disparaît : un tuteur sans élève n'a pas de sens.

### Mouvements (nouveau)

Chaque événement du parcours est un mouvement typé et daté : nouvelle inscription, transfert entrant, réadmission, réinscription, passage, redoublement, transfert sortant, retrait, diplômé. L'inscription en lot porte un type de mouvement et une **date d'entrée modifiable** (par défaut la rentrée, à corriger avec la date réelle). La sortie demande une date et un motif précis. Aucun mouvement n'en écrase un autre.

### Inscription en lot (révisé)

- **Où** : dans la liste des dossiers, ou depuis l'aperçu issu de l'import ; source « Sans classe » ou classe de l'année précédente.
- **Règles réutilisées** (`enrollment/policy.ts`) : élève actif, aucune inscription en cours dans l'année de la classe, effectif maximum respecté sur l'ensemble de la sélection.
- **Aperçu sans écriture** (`dryRun`) : place restante, motif de chaque refus, regroupement par classe si la colonne Classe est présente.
- **Application** : une transaction, tout ou rien, classe verrouillée. Si la sélection dépasse l'effectif, le bouton reste inactif et l'aperçu dit combien sont en trop.
- **Rejouable** : un élève inscrit quitte « Sans classe ».
- **Frais** : option explicite. Désactivée par défaut à l'amorçage (des élèves ont déjà payé), activée à la rentrée ou à la réinscription. Si activée, la structure de frais, l'échéance et le montant sont visibles dans l'aperçu.

### Règles de passage (nouveau)

Une règle est définie **par école, par cycle et par année** : seuil de passage, zone de délibération, limites de redoublement, décisions possibles. **Aucune valeur par défaut n'est livrée** ; si des valeurs d'exemple sont proposées, elles sont marquées « à confirmer par l'école ». L'aperçu du passage montre l'effet de la règle avant application. La destination n'est pas unique (seconde vers première, 3e vers 2nde selon la série) : la série cible se choisit en lot ou par élève.

### Examens (nouveau)

La liste des candidats est un **export**, produit pour saisie sur la plateforme d'État. Elle porte sur les classes d'examen, avec nom, prénoms, date et lieu de naissance, sexe, série. Les dossiers incomplets sont signalés, pas laissés passer ; la correction se fait uniquement dans la fiche élève. Les fenêtres d'inscription sont des données annuelles.

### Pièces et autorisations (nouveau)

Liste de pièces « à fournir » (acte de naissance, certificat de sortie, vaccination, assurance, photo), **jamais bloquante**. Autorisations enregistrées : communication de l'adresse, droit à l'image, sortie des demi-pensionnaires.

### Exports

Bulletins, emploi du temps, fiche élève et liste de candidats restent des sorties (PDF ou CSV) sans chemin d'import.

## Lots de travail

Le travail se fait en lots livrables un par un (un patch chacun) ; chaque lot laisse l'application utilisable et se teste seul.

| Lot | Objectif | Touche | Dépend de |
| --- | --- | --- | --- |
| 1 | Aide « Colonnes attendues » en plein écran avec exemple | Desktop | Rien |
| 2 | Retirer enseignants et tuteurs de l'import élèves | Desktop | Rien |
| 3 | Import élèves : correspondance des colonnes, matricule, colonne Classe, doublons (ancien élève, homonyme), tuteurs | Serveur et desktop | Lot 2 |
| 4 | Inscription en lot : type et date d'entrée, option frais, enchaînement depuis l'import | Serveur et desktop | Rien (utile après le lot 3) |
| 5 (optionnel) | Import enseignants dans l'écran Enseignants | Desktop | Lots 2 et 3 |
| 6 (nouveau) | Mouvements typés, formulaire de sortie, réadmission | Serveur et desktop | Lot 4 |
| 7 (nouveau) | Fiche élève en sections, contacts avec indicateurs, carte d'inscription | Serveur et desktop | Phase 0 |
| 8 (nouveau) | Passage guidé : règles paramétrables, redoublement, série cible, garde anti-relance | Serveur et desktop | Lots 4, 6 et 7 |
| 9 (nouveau) | Export des candidats aux examens et effectifs | Serveur et desktop | Lots 7 et 8 |

Les lots 6 à 9 sont décrits au niveau de l'intention ; leur détail fichier par fichier suivra l'audit du dépôt.

Nommage : chaque fonction et chaque fichier porte le nom de ce qu'il contient ; aucune logique ni construction de chaîne dans le JSX, tout passe par des fonctions pures testées.

### Lot 1 — Aide plein écran avec exemple type

- **Créer** `apps/desktop/src/lib/importExampleTable.ts` : `buildImportExampleTable(csvTemplate)` lit le modèle CSV existant (`csvTemplateFor`) et rend les en-têtes, les lignes d'exemple et les colonnes obligatoires. L'exemple et le modèle téléchargeable ont une seule source. **(révisé)** Le modèle inclut la colonne Classe (facultative) ; le modèle téléchargeable reste en CSV, le téléversement accepte aussi Excel.
- **Créer** `apps/desktop/src/screens/students/ImportExampleDialog.tsx` : un `ReusableDialog` plein écran (déjà dans `@epe/ui`) avec un tableau de 2 ou 3 lignes réalistes, les colonnes obligatoires marquées, les règles de format (séparateur, UTF-8, en-têtes français ou anglais) et le bouton « Télécharger le modèle ». Fermeture par bouton et Échap, focus rendu au déclencheur.
- **Modifier** `ImportTab.tsx` : supprimer le bloc des lignes 234 à 254 et `EXPECTED_COLUMNS` (lignes 42 à 61) ; ajouter un bouton à l'icône `info`, `aria-label` « Voir un exemple de fichier ».
- **Tests** : `importExampleTable.test.ts` (en-têtes, lignes, colonnes obligatoires, modèle vide).
- **Terminé quand** : plus aucune liste de champs dans l'écran, l'icône ouvre un exemple lisible, le modèle téléchargé est identique à l'exemple.

### Lot 2 — Import élèves seulement dans l'écran Élèves

- **Modifier** `ImportTab.tsx` : retirer le sélecteur de type (un seul type reste, `STUDENTS`), le titre de l'étape 1 devient « Télécharger le modèle et voir un exemple ».
- **Garder** `IMPORT_KIND_LABEL` complet dans `peopleLot2.ts` : l'historique des lots affiche encore les anciens lots « Enseignants » et « Tuteurs ».
- **Ne pas toucher** à l'énumération serveur `ImportKind` : aucune migration, les anciens lots restent lisibles.
- **Choix assumé** : l'assistant reste dans `screens/students/` ; il ne devient générique (`screens/import/`) que si le lot 5 est décidé.
- **Tests** : `peopleLot2.test.ts` mis à jour.

### Lot 3 — Correspondance des colonnes, matricule, doublons et tuteurs (révisé)

**Serveur (`apps/web/src/modules/import/`)**

- **Créer** `studentDuplicates.ts` (fonctions pures) : `normalizePersonName`, `buildStudentIdentityKey`, `findDuplicateStudentRows(rows, existingStudents)` qui rend, par ligne, le motif du tableau des doublons, **y compris « ancien élève » (réadmission proposée) et « homonyme à trancher »**. `existingStudents` inclut désormais les élèves sortis avec leur date de sortie.
- **Modifier** `policy.ts` : `NormalizedStudentRow` reçoit `matricule`, **`classroomName`**, `nationalId` et le tuteur ; `validateImportRows` les valide (téléphone obligatoire si tuteur, lien reconnu, unicité du `nationalId` seulement s'il est renseigné).
- **Modifier** `runImport.ts`, aperçu : lire une seule fois les élèves existants (matricule, nom, prénom, date, date de sortie), appliquer `findDuplicateStudentRows`, passer les lignes concernées en erreur ou en « à trancher ». Les décisions par ligne (réadmettre, même élève, autre élève) sont envoyées avec la confirmation.
- **Modifier** `runImport.ts`, application : garder le matricule fourni, sinon le générer ; **rapprocher le tuteur par téléphone et nom** (avec la décision de confirmation), sinon le créer ; créer le lien `GuardianStudent` (contact principal). Les doublons sont recalculés dans la transaction : si un élève est apparu entre l'aperçu et la confirmation, tout le lot est refusé avec « Relancez la vérification ».
- **Vérifier ou créer** dans `services/guardian` et `services/guardian-student` : recherche par téléphone et nom, création du lien en transaction. À localiser : le service de création de `Contact`.
- **Aucune migration** attendue pour ce lot : `Student.matricule`, `GuardianStudent` et `Contact` existent, et les données des lignes sont du JSON. La colonne Classe n'est lue que pour l'aperçu d'inscription (à confirmer à l'audit).

**Desktop**

- **Modifier** `lib/peopleLot2.ts` : alias d'en-têtes (matricule, classe, identifiant national, tuteur, téléphone, lien), modèle élèves mis à jour, lecture d'Excel en plus du CSV.
- **Créer** dans `lib/` : `buildColumnMapping(headers)` qui propose une correspondance par alias et signale les colonnes non reconnues (remplace `detectUnknownCsvColumns`, qui se contentait de les ignorer).
- **Modifier** `ImportTab.tsx` : étapes téléversement, **correspondance des colonnes**, validation, envoi ; affichage des lignes « à trancher » avec leur décision.
- **Tests** : `studentDuplicates.test.ts`, `policy` (matricule, tuteur, classe, identifiant national), `peopleLot2.test.ts` (en-têtes, colonne inconnue, Excel), `columnMapping.test.ts`.

### Lot 4 — Inscription en lot (révisé)

**Serveur**

- **Créer** `modules/admission/planBulkEnrollmentPolicy.ts` (pur, voisin de `promoteClassroomPolicy.ts`) : `planBulkEnrollment` rend, par élève, « inscrit » ou un motif de refus (motifs de `enrollment/policy.ts`), la place restante, le dépassement, **et le regroupement par classe quand plusieurs classes cibles sont demandées**.
- **Créer** `modules/admission/enrollStudentsInBulk.ts` : schéma (`classroomId` ou affectations par classe, `studentIds`, `movementType`, `entryDate`, `generateFees`, `dryRun`, 500 élèves max), `dryRun` vrai par défaut, une transaction via `createEnrollmentInTx`, tout ou rien. Si `generateFees` est vrai, les frais sont créés comme dans `admitApplicant` ; faux par défaut.
- **Modifier** `services/enrollment/actions/enrollment.mutations.ts` : `enrollStudentsInBulkAction` (permission `ENROLLMENT` / `CREATE`, audit, même forme que `promoteClassroomAction`) ; l'exporter dans `lib/rpc/actions.ts`.

**Desktop**

- **Créer** `lib/bulkEnrollmentSelection.ts` (pur) : sélection, compteur, ids, message du bilan d'aperçu.
- **Créer** `screens/students/BulkEnrollmentDialog.tsx` : source, élagage de la liste, classe cible avec places restantes, type de mouvement, date d'entrée modifiable, option frais (désactivée par défaut), aperçu, bouton « Inscrire N élèves » inactif en cas de dépassement.
- **Modifier** `StudentsScreen.tsx` : cases à cocher (le clic sur la case n'ouvre pas la fiche), « tout sélectionner » sur « Sans classe », barre d'action « N sélectionnés · Inscrire en classe ». Entrée depuis l'aperçu d'import quand la colonne Classe est présente.
- **Tests** : `planBulkEnrollmentPolicy` (effectif, déjà inscrit, inactif, dépassement, ordre, regroupement par classe, frais), `bulkEnrollmentSelection`.

### Lot 5 — Enseignants (optionnel, à confirmer)

- Déplacer l'assistant d'import dans `screens/import/`, le paramétrer par type, l'ouvrir depuis l'écran Enseignants. Les règles de doublons s'étendent à nom, prénom et date d'embauche ou téléphone.
- Si l'amorçage des enseignants n'est pas voulu, ce lot est abandonné et le code serveur `TEACHERS` reste inutilisé jusqu'à suppression explicite.

### Lots 6 à 9 (nouveaux, intention)

- **Lot 6 — Mouvements et sorties** : modèle de mouvement typé et daté ; formulaire de sortie court (date de dernière présence, motif précis, école suivante facultative, notification) ; réadmission depuis l'import ou la liste des sortis ; historique dépliable sur la fiche.
- **Lot 7 — Fiche élève** : en-tête fixe, boutons à compteurs, sections séparées, contacts avec indicateurs, carte d'inscription, permissions santé et notes.
- **Lot 8 — Passage guidé** : règles par école, cycle et année ; décisions anticipées (redoublement, non-retour) par élève ou par classe ; série cible ; assistant en trois étapes avec récapitulatif chiffré visible ; garde anti-relance et point de restauration ; retour par action.
- **Lot 9 — Examens et effectifs** : export des candidats avec signalement des dossiers incomplets ; effectifs par classe, sexe et redoublants.

## Tests à écrire

Toute la logique métier est dans des fonctions pures, testées sans base ; la transaction est vérifiée par une recette manuelle.

| Fichier de test | Cas limites à couvrir |
| --- | --- |
| `studentDuplicates.test.ts` | « MENSAH Ama » et « Mensah  AMA » ; « Éloïse » et « Eloise » ; « Jean-Pierre » et « Jean Pierre » ; même nom sans date (décision par ligne) ; deux lignes identiques ; matricule existant ; même matricule deux fois ; jumeaux = pas un doublon ; **élève sorti = proposition de réadmission ; identifiant national facultatif et unique seulement s'il est renseigné** |
| `policy` (import) | Matricule vide ou trop long ; tuteur sans téléphone ; lien inconnu ; ligne valide sans tuteur ; **classe inconnue** |
| `peopleLot2.test.ts` | En-têtes français et anglais ; BOM, point-virgule et virgule ; **fichier Excel** |
| `columnMapping.test.ts` (nouveau) | Alias reconnus ; colonne inconnue proposée à la correspondance ; colonne ignorée signalée |
| `guardianMatching.test.ts` (nouveau) | Même téléphone et même nom = réutilisation proposée ; même téléphone, nom différent = confirmation ; téléphone partagé dans une famille |
| `importExampleTable.test.ts` | Modèle à une ligne, modèle vide, colonnes obligatoires marquées |
| `planBulkEnrollmentPolicy.test.ts` | Effectif exactement atteint (30 sur 30) puis dépassé (31 refusé) ; classe sans maximum ; déjà inscrit ; inactif ; sélection vide ; nombre exact en trop ; **regroupement par classe ; frais activés ou non** |
| `bulkEnrollmentSelection.test.ts` | Tout sélectionner, désélectionner, sélection conservée quand le filtre change |
| `promotionRules.test.ts` (nouveau) | Règle sans valeur par défaut ; zone de délibération ; limite de redoublement ; série cible ; relance refusée |
| `examCandidates.test.ts` (nouveau) | Dossier incomplet signalé ; classes d'examen seulement ; fenêtre d'inscription lue depuis les données |

### Recette manuelle

1. Ouvrir l'import, cliquer l'icône info : l'exemple s'affiche en plein écran, colonnes obligatoires marquées, fermeture par Échap.
2. Importer un fichier Excel de 20 élèves (deux fratries partageant un tuteur) avec une colonne mal nommée : l'étape de correspondance la propose ; 20 lignes valides, 20 fiches « Sans classe », un seul tuteur par famille.
3. Réimporter le même fichier : 20 lignes en erreur « Élève déjà présent ».
4. Importer une ligne correspondant à un élève sorti : « Réadmettre » est proposé.
5. Importer une ligne avec un matricule existant : erreur explicite.
6. Importer un fichier avec colonne Classe : l'aperçu d'inscription est regroupé par classe.
7. Classe limitée à 15 : sélectionner 20 élèves, l'aperçu annonce 5 en trop et le bouton reste inactif ; en sélectionner 15, confirmer : 15 inscrits, 5 restent « Sans classe ».
8. Inscription en lot avec l'option frais désactivée : aucune facture ; activée : les frais apparaissent dans l'aperçu puis sont créés.
9. Rouvrir « Sans classe » : les inscrits n'y sont plus.
10. Passage d'année : le récapitulatif chiffré est visible avant confirmation ; relancer l'opération est refusé.

## Risques, hors périmètre, questions ouvertes

### Risques et parades

| Risque | Parade |
| --- | --- |
| Doublons créés entre l'aperçu et l'application | Doublons recalculés dans la transaction d'application |
| Connexion unique de PGlite : lecture du dernier matricule impossible dans la transaction | Lecture avant la transaction, vérification d'unicité à l'écriture |
| Fichier trop gros | Plafond de 500 élèves par import conservé, message clair au-delà |
| Données personnelles dans `ImportRow` | Purge prévue (R4), hors de ce plan mais à ne pas aggraver |
| Anciens lots TEACHERS et GUARDIANS déjà en base | Restent lisibles dans l'historique ; on retire seulement le choix dans l'écran |
| Arbre local divergent de `origin/main` | Repartir d'un état à jour avant de coder |
| **Relance du passage d'année (nouveau)** | Garde anti-relance, point de restauration, aperçu sans écriture |
| **Règles de passage mal paramétrées (nouveau)** | L'aperçu montre l'effet de la règle avant application ; aucune valeur par défaut non confirmée |
| **Dates de naissance approximatives (nouveau)** | Date signalée comme approximative ; homonymes tranchés par ligne plutôt que bloqués |
| **Règles officielles qui changent (nouveau)** | Tout est paramétrable par année ; rien en dur |

### Hors périmètre

- Import ou export des bulletins, du planning, de la fiche élève et de la liste de candidats : exports en lecture seule.
- Saisie sur les plateformes d'État (l'application produit les listes, elle ne les remplace pas).
- Import de notes.
- Purge des lignes d'import (R4).
- Changement de classe ou transfert d'un élève déjà inscrit.
- Durée de conservation des dossiers : configurable, sortie du plan.

### Questions tranchées par la recherche

| # | Question | Réponse |
| --- | --- | --- |
| 1 | Homonyme sans date | Avertir, avec décision explicite par ligne |
| 2 | Tuteur par téléphone | Oui, avec contrôle du nom et confirmation |
| 3 | Frais à l'inscription en lot | Option explicite : désactivée à l'amorçage, activée à la rentrée |
| 4 | Bouton « Nouvel élève » | Conservé, mêmes contrôles et proposition d'inscrire |
| 7 | CSV `matricule;classe` | Oui, via la colonne Classe facultative |
| — | Redoublement | Géré dès la phase 4 |
| — | Conservation | Configurable, hors plan |

### Restent à trancher pour l'adaptation à EPE

1. Import `GRADES` (constat 11) : conservé ou retiré.
2. Import enseignants (lot 5) : déplacé ou abandonné.
3. Longueur du lieu de naissance : aligner 120 et 100.
4. Santé et notes de l'élève : saisies dans l'application avec accès restreint, ou hors périmètre.
5. Contact d'urgence : obligatoire à l'inscription ou non.
6. Pièces justificatives : stockées dans l'application, donc après le chantier de stockage de fichiers.
7. Résultats de l'audit du dépôt (liste « Points à auditer »).

