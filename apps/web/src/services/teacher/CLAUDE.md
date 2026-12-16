# Teacher (teacher)

Service du modèle `Teacher` — norme : skills/service-module-pattern/SKILL.md.

Un enseignant est un compte (`User`) rattaché à l'école (`UserSchool` rôle `TEACHER`) + une fiche `Teacher`.
Deux entrées : l'acceptation d'une invitation (`modules/invitation`) et la création directe par l'école
(`modules/teacher/manageTeacher.ts`, action `createTeacherAction`).

## Fichiers

| Fichier | Rôle |
|---------|------|
| `actions/index.ts` | Barrel exports des actions |
| `actions/teacher.mutations.ts` | Écritures serveur (Validation + AuthGuard) |
| `actions/teacher.queries.ts` | Lectures serveur exposées au frontend |
| `cache.ts` | <SERVICE>_GRAPH : événement → tags à invalider |
| `database/index.ts` | Barrel interne (non exporté) |
| `database/teacher.mutations.ts` | Requêtes Prisma (tryConstraint + invalidateEvent) |
| `database/teacher.queries.ts` | Requêtes Prisma (lectures avec cache) |
| `generated.types.ts` | Types générés automatiquement (DTOs de lecture) |
| `index.ts` | Point d'entrée du service (export actions + types) |
| `policy.ts` | Règles pures (mot de passe provisoire) |
| `server.ts` | Barrel server-only (autres services / modules) |
| `types.ts` | DTOs et types du domaine |
| `validation.ts` | Schémas Valibot |
## Règles propres au service
- Création directe, deux modes (`passwordMode`) : `GENERATED` (défaut) — mot de passe de 12 caractères sans caractères ambigus, généré côté serveur et rendu **une seule fois** ; `FIXED` — mot de passe défini par l'école (8 à 128 caractères), jamais renvoyé. Dans les deux cas : `AuthUser.mustChangePassword = true`, jamais stocké en clair, jamais journalisé (l'audit ne porte que l'id).
- Un courriel déjà connu est refusé (pas de rattachement silencieux d'un compte tiers) : passer par une invitation.
- Retrait = soft delete de `Teacher` + `UserSchool` TEACHER passé `INACTIVE` (le compte reste), dans une seule transaction. Refusé tant que l'enseignant a des créneaux (`countTeacherTimetableSlots`).
- `activateTeacher` et `removeTeacherRecord` prennent un `tx` et n'invalident pas le cache : l'orchestrateur le fait après le commit.
- ⚠ Pas de modification de nom/courriel ni de habilitations (`TeacherSubject`) pour l'instant.
