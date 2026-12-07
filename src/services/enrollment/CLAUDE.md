# Enrollment (enrollment)

Service du modèle `Enrollment` — norme : skills/service-module-pattern/SKILL.md.

## Fichiers

| Fichier | Rôle |
|---------|------|
| `actions/enrollment.queries.ts` | Lecture des inscriptions (permission ENROLLMENT READ) |
| `actions/enrollment.mutations.ts` | Inscrire, changer de classe, retirer (ENROLLMENT CREATE / UPDATE) |
| `cache.ts` | `ENROLLMENT_GRAPH` : invalide aussi `STUDENT` (colonne classe) et `CLASSROOM` (effectifs) |
| `constants.ts` | Libellés FR des statuts |
| `database/enrollment.queries.ts` | Lectures cachées + lectures du moteur d'appel (non cachées, inchangées) |
| `database/enrollment.mutations.ts` | Écritures transactionnelles avec verrou de ligne (élève, classe) |
| `scope.ts` | Définition unique de l'inscription courante (`CURRENT_ENROLLMENT`), importable par les autres services |
| `policy.ts` | Règles pures : une inscription ACTIVE par élève et par année, effectif max, même année |
| `types.ts` / `generated.types.ts` | Types de données et DTOs |
| `validation.ts` | Schémas Valibot (changement de classe via `validateWithId`) |
| `server.ts` | Exports `database/` pour les autres services (attendance-sync…) |

## Règles propres au service
- **Inscription courante = `leftAt: null` + `deletedAt: null`** (`scope.ts`, `CURRENT_ENROLLMENT`). Tout filtre « l'élève est dans la classe » l'utilise — jamais `status: 'ACTIVE'`. `status` ne porte que la raison de la sortie ; `deletedAt` est réservé à une suppression administrative.
- Une seule inscription courante par élève et par année scolaire (l'année vient de la classe) — garde applicative dans la transaction, élève et classe verrouillés (`FOR UPDATE`).
- Changement de classe = clôture (`leftAt` + `status: TRANSFERRED`) + nouvelle ligne, dans la même année. L'élève et l'ancienne classe ne sont jamais modifiés par `update`.
- `maxStudents` est vérifié sur les inscriptions courantes, dans la transaction.
- Retrait logique = `leftAt` + `status: WITHDRAWN` (la ligne reste : notes, présences, frais) ; pas de `remove*`/`delete*` (historique).
- `@@unique([studentId, classroomId])` : un élève ne peut pas être réinscrit dans une classe où il a déjà une ligne (même clôturée). ⚠ À revoir si le cas « retour dans l'ancienne classe » se présente.
- Événements `ENROLLMENT_*` : invalident `ENROLLMENT`, `STUDENT` (liste + détail) et `CLASSROOM` (classes concernées).
- Changement de classe et retrait sont audités (`UPDATE`).
