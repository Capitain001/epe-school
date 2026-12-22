# Progression générale : plan ELEVE

Plan de référence : `docs/plans/ELEVE.md`
Dernière mise à jour : 2026-12-22

Règle de tenue : ce fichier est mis à jour à chaque fin de session de travail. Chaque phase en cours a son propre fichier `ELEVE-phase-N.md` dans ce dossier, avec le détail des tâches et le journal.

## État des phases

| Phase | Objectif | Statut | Fichier de suivi |
| --- | --- | --- | --- |
| Recherche | Structure administrative, UX, cadre togolais | Terminée et validée | (voir ELEVE.md) |
| Plan | Révision 2 + questions ouvertes tranchées | Terminé | `ELEVE.md` |
| 0. Socle | Aides à trois niveaux, erreurs lisibles, paramètres | Terminée (tests verts et recette passée) | `ELEVE-phase-0.md` |
| 1. Amorçage | Import élèves sûr (lots 1 à 3) | Terminée (lots 1 à 3 codés et testés, clôturée dans `passasion.md`) | `ELEVE-phase-1.md` |
| 2. Inscription | Inscription en lot (lot 4) | En cours : lot 4 codé et testé, recette manuelle à passer | `ELEVE-phase-2.md` |
| 3. Fiche élève | Sections, contacts, carte d'inscription (lot 7) | En cours : lot 7 codé et testé, recette manuelle à passer | `ELEVE-phase-3.md` |
| 4. Cycle de vie | Mouvements, sorties, passage guidé (lots 6 et 8) | Non commencée | à créer |
| 5. Documents et conservation | Exports, pièces, autorisations | Non commencée | à créer |
| 6. Liste et recherche | Recherche globale, vues de cycle de vie | Non commencée | à créer |
| 7. Examens et rapports | Export candidats, effectifs (lot 9) | Non commencée | à créer |

Légende : Non commencée · En cours · Bloquée · Terminée (tests verts et recette passée).

## Jalons calendaires (Togo)

| Échéance | Ce qui doit être prêt |
| --- | --- |
| Juillet 2027 (fin d'année scolaire, vacances le 16 juillet) | Phase 4 : passage de fin d'année |
| Octobre 2027 (ouverture des inscriptions aux examens) | Phase 7 : export des candidats |

## Décisions prises depuis la révision 2 (2026-12-20)

| Sujet | Décision |
| --- | --- |
| Import `GRADES` | Conservé côté serveur, non exposé au bureau ; l'import de notes reste hors périmètre de ce plan |
| Import enseignants (ancien lot 5) | Retiré de ce plan : traité par une tâche « enseignants » séparée |
| Longueur du lieu de naissance | Alignée sur 120 caractères (saisie directe incluse), pour ne jamais tronquer une donnée importée |
| Santé et notes de l'élève | Saisies dans l'application avec accès restreint par permission (prévu par le projet) |
| Contact d'urgence | Recommandé, jamais bloquant : avertissement à l'inscription, non exigé à l'import |
| Pièces justificatives | Liste de suivi « fourni / à fournir » dès la phase 3, sans fichier ; stockage des fichiers après le chantier de stockage (phase 5) |
| Audit du dépôt | À faire dans la phase 0 (voir `ELEVE-phase-0.md`) |

## Blocages en cours

Aucun. Le dépôt est cloné depuis `github.com/Capitain001/epe-school` ; la génération Prisma demande le contournement noté dans le journal (`binaries.prisma.sh` est bloqué dans le bac à sable).

## Journal général

| Date | Événement |
| --- | --- |
| 2026-12-20 | Recherche close, plan révisé (révision 2) validé, questions ouvertes tranchées, fichiers de suivi créés |
| 2026-12-20 | Audit du dépôt fait (A1 à A11). Constats clés : dialogue, panneau (`Drawer`), indicateurs de tuteur, niveaux, séries et trimestres existent déjà ; manquent le popover, les codes d'erreur stables, le type d'entrée, l'urgence avec ordre, le sous-cycle, les règles de passage |
| 2026-12-20 | Phase 0 : livrables B1 à B8 codés (aides, codes d'erreur stables, catalogue des messages, séries A4/C/D, lieu de naissance à 120) ; tests verts ; reste la recette manuelle |
| 2026-12-21 | Phase 0 (Socle) clôturée : tests et recette manuelle (4 points) validés, passation mise à jour dans `docs/passasion.md`. Prêt pour la Phase 1 (Amorçage) |
| 2026-12-21 | Plan détaillé de la Phase 1 créé (`ELEVE-phase-1.md`) : audit pré-démarrage (C1–C9, dont `Contact` et `StudentInfo` sans migration) et exigences UX issues du retour sur `ImportTab.tsx` (aperçu tabulaire, pas-à-pas à une action primaire, séparation brouillon/historique) |
| 2026-12-21 | Phase 1 : lots 1 à 3 codés (exemple plein écran source unique, pas-à-pas 4 étapes + aperçu tabulaire, brouillons séparés de l'historique, lecteur Excel `.xlsx`, correspondance des colonnes, doublons/anciens élèves/homonymes, tuteurs + `Contact`, `nationalId`) ; tests et `tsc` verts ; reste la recette manuelle |
| 2026-12-21 | Phase 1 reportée dans `docs/passasion.md` ; démarrage de la Phase 2 : Inscription en lot (`ELEVE-phase-2.md`) |
| 2026-12-21 | Phase 2 (Lot 4) codée : migration `Enrollment.movementType` validée double passe PGlite, `planBulkEnrollment` + `enrollStudentsInBulkAction`, sélection multiple « Sans classe », dialogue unifié `BulkEnrollmentDialog` (classe unique + multi-classes depuis l'import, frais optionnels, `HelpDrawerButton`), tests et `tsc` verts ; reste la recette manuelle |
| 2026-12-21 | Plan détaillé de la Phase 3 rédigé (`ELEVE-phase-3.md`, audit C1–C7) ; en attente de validation avant codage |
| 2026-12-22 | Phase 3 (Lot 7) codée : migration `student_profile_sections` validée double passe PGlite, service `student-info` filtré par permissions (`DOCUMENT_MEDICAL` / `DISCIPLINE`), tuteurs (`Contact.phone`, `livesWith`, `emergencyOrder`), historique d'inscriptions, `StudentDrawer` refondu en 5 sections avec en-tête fixe et compteurs ; tests, `tsc` et `vite build` verts ; reste la recette manuelle |
