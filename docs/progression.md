# Plan d'implémentation — synthèse

## État actuel (vérifié dans le code)

- **Fait** : auth, inscription d'école, invitations, membres, fonctions/permissions
- **Fait** : service `academic-year` + page `/academic-years`
- **Fait** : moteur de synchro d'appel (`attendance-sync`, `/api/sync/attendance`, `/api/sync/roster`) — sans écran
- **Fait** : services `student` et `enrollment` + gestion des élèves et affectation/changement/retrait de classe depuis `/students`
- **Fait** : suivi des connexions et blocage (services `user-session`, `user-device`, écran Accès) + mot de passe à changer à la première connexion
- **Fait** : services `teacher` et `timetable-slot` complets (création directe d'enseignant, emploi du temps avec contrôle des chevauchements) + écrans Enseignants et Emploi du temps dans `apps/desktop`
- **Fait (couche DB seulement, sans actions ni cache)** : `attendance`, `invitation`, `user-function`
- **Fait** : package `@epe/ui` (`packages/ui`) : composants, thème et styles partagés par `apps/desktop` et `apps/teacher` (voir `docs/techs/ui.md`)
- **Fait** : Étape 0 (contraintes DB, gabarit de service, granularité un modèle = un service, `seed:demo`)
- **Fait** : Lot 1 couche services — `term`, `cycle`, `grade-level`, `series`, `subject`, `room`, `classroom`, `class-subject`
- **Fait** : Shell applicatif — groupe de routes `(app)` (sidebar, en-têtes, tables à plat via `src/components/app/`), `EntityManager` en liste + formulaire à plat
- **Fait** : routage des clients avec TanStack Router (`apps/desktop`, `apps/teacher` ; voir `docs/techs/desktop.md`)
- **Fait** : Lot 1b écrans — `/structure` + 6 sous-pages (terms, levels, subjects, rooms, classes, classes/[id]) via `EntityManager.tsx`
- **Aucun service complet** : guardian, guardian-student, evaluation, grade, finance (frais/paiements/caisse/dépenses), plan/subscription

## Plan court (étapes restantes)

| Étape | Contenu | Dépend de |
|---|---|---|
| ~~0~~ | ~~Remise en ordre~~ ✅ | — |
| ~~0b~~ | ~~Seed démo~~ ✅ | 0 |
| ~~1~~ | ~~Services term/cycle/grade-level/series/subject/room/classroom/class-subject~~ ✅ | 0 |
| ~~1b~~ | ~~Écrans de structure~~ ✅ | 1 |
| **2** | **Services `guardian`, `guardian-student`, `teacher-subject` (+ liens et affectations) puis leurs pages** (`teacher` fait) | 1 |
| ~~3~~ | ~~Emploi du temps~~ ✅ (écran d'appel : application enseignant) | 1, 2 |
| 5 | Évaluations, saisie, verrouillage, bulletins | 2 |
| 6 | Finances : frais, paiements/reçus, caisse, dépenses | 2 |
| 7 | Abonnement/limites (`school-usage`), chiffrement local, rate limiting, desktop | tout |

*(Les lots 5 et 6 peuvent avancer en parallèle une fois le lot 2 fini. Messagerie et documents restent hors v1.)*

## Phase suivante : **Lot 2 — Personnes**

**Périmètre restant** :
- Services selon la norme du skill : `guardian` (+ liens tuteur↔élève), `teacher` (enseignants + affectations)
- Ajouter au passage : **professeur principal de classe** et **enseignant par matière** (reportés du lot 1b)
- Pages correspondantes, en réutilisant `EntityManager.tsx`. La gestion des élèves et leur affectation à une classe sont déjà disponibles sur `/students`.
- Migrer les services existants en couche DB seule (`teacher`) au fil du lot, sans tout refaire