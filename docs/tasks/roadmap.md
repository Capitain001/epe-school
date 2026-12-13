# Feuille de route

État au 2026-12-06. Convention : un lot est terminé quand ses services respectent le skill
`service-module-pattern` (`bun run ts:check`, `generate:naming`, `generate:types-check` et
`generate:api --check` verts), que ses règles métier ont des tests, et que ses écrans existent.

## Terminé
- Authentification, inscription d'école, invitations par lien, liste des membres, fonctions et permissions (lot 4).
- Service `academic-year` + page `/academic-years`.
- Moteur de synchronisation de l'appel (`modules/attendance-sync`, `/api/sync/*`) — sans écran.
- Générateurs (`docs/cmd/generators.md`), contraintes DB (`CONSTRAINT_ERROR`), données de démo (`bun run seed:demo`).
- **Lot 1 — services** : `term`, `cycle`, `grade-level`, `series`, `subject`, `room`, `classroom`, `class-subject`.
- **Lot 1b — écrans** : `/structure` (hub), `/structure/terms`, `/structure/levels` (cycles, niveaux, séries), `/structure/subjects`, `/structure/rooms`, `/structure/classes` et `/structure/classes/[classroomId]` (matières, coefficients). Composant générique : `src/components/structure/EntityManager.tsx`.
- **Étape 2a — élèves et inscriptions** : services `student` et `enrollment`, gestion des élèves et affectation/changement/retrait de classe depuis `/students`.

## Prochaines étapes
| # | Lot | Contenu | Dépend de |
|---|---|---|---|
| 2 | Personnes | Services `guardian`, `guardian-student`, `teacher`, `teacher-subject` ; pages et affectations (professeur principal, enseignant par matière) | 1 |
| 3 | Appel | Service `timetable-slot` (V2), emploi du temps, écran mobile d'appel branché sur la synchro | 1, 2 |
| 5 | Notes | `evaluation`, `grade`, verrouillage (`APPROVE`), bulletins | 2 |
| 6 | Finances | `fee-structure`, `student-fee`, `payment` (+ reçus), `cash-session`, `expense-category`, `expense` | 2 |
| 7 | Production | Abonnement et limites (`school-usage`), chiffrement local, limitation de débit, desktop | tout |

Services encore en couche base seule (sans `actions/` ni cache V2) : `attendance`, `teacher`,
`timetable-slot`, `invitation`, `user-function` — à migrer au fil des lots qui les touchent.
Hors v1 : messagerie, documents.
