# Phase 0 : Socle

Plan : `docs/plans/ELEVE.md` · Progression générale : `docs/plans/ELEVE-progression.md`
Statut : **En cours, audit du dépôt à faire**
Dernière mise à jour : 2026-12-20

## Objectif

Poser ce dont toutes les autres phases dépendent : aides à trois niveaux, erreurs lisibles, et paramètres (niveaux, séries, périodes) qui ne sont jamais écrits en dur. Rien de visible côté élève n'est livré ici, mais plus aucune erreur des écrans élèves ne doit rester sans explication.

## Fin quand

- Plus aucune erreur sans explication dans les écrans élèves.
- Les trois composants d'aide existent et sont réutilisés (un seul import dans le code, pas de copie).
- Niveaux, séries et périodes sont des données paramétrables par école et par année, avec des valeurs de départ pour le Togo modifiables.
- Tests verts, recette ci-dessous passée.

## Étape A : audit du dépôt (à faire en premier)

Rien n'est codé avant que cette liste soit remplie. Pour chaque point : constat, fichier concerné, conséquence sur le plan.

| # | Point à auditer | Constat | Fichier | Statut |
| --- | --- | --- | --- | --- |
| A1 | Composant d'aide plein écran (`ReusableDialog` plein écran dans `@epe/ui`) et icône `info` | | | À faire |
| A2 | Existence d'un panneau latéral et d'un popover réutilisables dans `@epe/ui` | | | À faire |
| A3 | Codes d'erreur actuels des services élèves, inscription et import : stables ou texte libre ? | | | À faire |
| A4 | Modèle de niveaux, séries et périodes : existe-t-il, est-il paramétrable par école et par année ? | | | À faire |
| A5 | Type de mouvement et date d'entrée sur l'inscription | | | À faire |
| A6 | Colonne ou champ « classe » dans le flux d'import | | | À faire |
| A7 | Rapprochement des tuteurs (aujourd'hui par téléphone seul ?) | | | À faire |
| A8 | Contacts du dossier : responsable légal, urgence (ordre), autorisé à récupérer, « vit avec » | | | À faire |
| A9 | Motifs de sortie ; redoublement et série cible dans `promoteClassroom` | | | À faire |
| A10 | Service de création de `Contact` (à localiser) | | | À faire |

Les points A5 à A10 servent les phases 1 à 4 ; ils sont audités ici pour valider le plan une seule fois, mais leurs corrections ne font pas partie de la phase 0.

## Étape B : livrables

| # | Tâche | Détail | Statut |
| --- | --- | --- | --- |
| B1 | `FullScreenInfoDialogButton` | Icône info + dialogue plein écran ; fermeture par bouton et Échap ; focus rendu au déclencheur ; contenu lu depuis un fichier de contenu séparé | À faire |
| B2 | Panneau latéral d'aide | Composant réutilisable, mêmes règles d'accessibilité | À faire (selon A2) |
| B3 | Popover d'aide courte | Définition d'un champ ou d'un statut | À faire (selon A2) |
| B4 | Codes d'erreur stables côté serveur | Un code et des paramètres, jamais du texte libre | À faire (selon A3) |
| B5 | `describeStudentOperationError` | Fonction pure : code et paramètres vers une phrase ; dit toujours si quelque chose a été écrit | À faire |
| B6 | Fichier unique des messages | Catalogue du plan (doublon, ancien élève, homonyme, tuteur proche, pièce manquante, dossier incomplet, date invalide, colonne inconnue, classe pleine, déjà inscrit, inactif, imprévue avec code de référence) | À faire |
| B7 | Paramètres : niveaux, séries, périodes | Données par école et par année ; valeurs de départ Togo (primaire CP1 à CM2 en trois sous-cycles, collège 6e à 3e, lycée 2nde à Tle avec séries A4, C, D, trois trimestres) ; rien en dur ; aucune règle de passage livrée par défaut | À faire (selon A4) |
| B8 | Lieu de naissance aligné sur 120 | Saisie directe et import | À faire |

## Tests prévus

| Fichier | Cas |
| --- | --- |
| `describeStudentOperationError.test.ts` | Chaque code du catalogue donne la bonne phrase ; code inconnu donne le message d'erreur imprévue avec code de référence ; le message dit si quelque chose a été écrit |
| Composants d'aide | Échap ferme le dialogue ; le focus revient au déclencheur ; le contenu vient du fichier de contenu |
| Paramètres | Un niveau ou une série ajoutés par l'école apparaissent partout sans modifier le code ; deux années ont des périodes différentes |

## Recette manuelle

1. Provoquer chaque erreur du catalogue dans un écran élève : la phrase est lisible et indique l'action à faire.
2. Ouvrir une aide plein écran : fermeture par bouton et par Échap, le focus revient sur l'icône.
3. Modifier les dates des trimestres d'une année : l'année suivante n'est pas affectée.
4. Ajouter une série à un niveau : elle est proposée dans la création de classe sans modification du code.

## Décisions qui touchent cette phase

- Rien en dur : règles de passage, niveaux, séries, périodes, fenêtres d'examen.
- Aucune règle de passage n'est livrée par défaut.
- Lieu de naissance : 120 caractères partout.

## Journal de la phase

| Date | Événement | Reste à faire |
| --- | --- | --- |
| 2026-12-20 | Fichier créé. Dépôt non accessible dans la session de rédaction : audit A1 à A10 non fait | Lancer l'audit dans une session qui a le dépôt |
