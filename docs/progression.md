# Plan d'implémentation — synthèse

## État actuel (vérifié dans le code)

- **Fait** : auth, inscription d'école, invitations, membres, fonctions/permissions
- **Fait** : service `academic-year` + page `/academic-years`
- **Fait** : moteur de synchro d'appel (`attendance-sync`, `/api/sync/attendance`, `/api/sync/roster`) — sans écran
- **Fait** : Lot 2a — service `enrollment` complet (inscrire, changer de classe, retirer ; verrous de ligne, effectif max, cache `STUDENT`/`CLASSROOM`) + affectation de classe depuis `/students`
- **Fait (couche DB seulement, sans actions ni cache)** : `attendance`, `teacher`, `timetable-slot`, `invitation`, `user-function`
- **Fait** : Étape 0 (contraintes DB, gabarit de service, granularité un modèle = un service, `seed:demo`)
- **Fait** : Lot 1 couche services — `term`, `cycle`, `grade-level`, `series`, `subject`, `room`, `classroom`, `class-subject`
- **Fait** : Shell applicatif — groupe de routes `(app)` (sidebar, en-têtes, tables à plat via `src/components/app/`), `EntityManager` en liste + formulaire à plat
- **Fait** : Lot 1b écrans — `/structure` + 6 sous-pages (terms, levels, subjects, rooms, classes, classes/[id]) via `EntityManager.tsx`
- **Aucun service** : student, guardian, evaluation, grade, finance (frais/paiements/caisse/dépenses), plan/subscription

## Plan court (étapes restantes)

| Étape | Contenu | Dépend de |
|---|---|---|
| ~~0~~ | ~~Remise en ordre~~ ✅ | — |
| ~~0b~~ | ~~Seed démo~~ ✅ | 0 |
| ~~1~~ | ~~Services term/cycle/grade-level/series/subject/room/classroom/class-subject~~ ✅ | 0 |
| ~~1b~~ | ~~Écrans de structure~~ ✅ | 1 |
| **2** | **Services `student`, `guardian`, `enrollment`, `teacher` (+ liens, affectations) puis leurs pages** | 1 |
| 3 | Emploi du temps + écran mobile d'appel branché sur le moteur de synchro | 1, 2 |
| 5 | Évaluations, saisie, verrouillage, bulletins | 2 |
| 6 | Finances : frais, paiements/reçus, caisse, dépenses | 2 |
| 7 | Abonnement/limites (`school-usage`), chiffrement local, rate limiting, desktop | tout |

*(Les lots 5 et 6 peuvent avancer en parallèle une fois le lot 2 fini. Messagerie et documents restent hors v1.)*

## Phase suivante : **Lot 2 — Personnes**

**Périmètre** :
- Services selon la norme du skill : `student`, `guardian` (+ liens tuteur↔élève), `enrollment` (inscriptions), `teacher` (enseignants + affectations)
- Ajouter au passage : **professeur principal de classe** et **enseignant par matière** (reportés du lot 1b)
- Pages correspondantes, en réutilisant `EntityManager.tsx`
- Migrer les services existants en couche DB seule (`teacher`) au fil du lot, sans tout refaire