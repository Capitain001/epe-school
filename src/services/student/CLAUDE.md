# Student (student)

Service du modèle `Student` — norme : skills/service-module-pattern/SKILL.md.

## Fichiers

| Fichier | Rôle |
|---------|------|
| `actions/student.queries.ts` | Lectures exposées (liste, détail) |
| `actions/student.mutations.ts` | Création, modification, suppression (permission STUDENT) |
| `cache.ts` | `STUDENT_GRAPH` : événements → tags |
| `constants.ts` | Libellés FR (sexe, statut) |
| `database/student.queries.ts` | Lectures Prisma cachées + dernier matricule |
| `database/student.mutations.ts` | Écritures Prisma, génération du matricule avec réessai |
| `policy.ts` | Règle pure : séquence de matricule |
| `types.ts` / `generated.types.ts` | Types de données et DTOs |
| `validation.ts` | Schémas Valibot |

## Règles propres au service
- Le matricule est généré à l’admission (`policy.ts` + `createStudent`), jamais saisi ni modifiable ; unicité (schoolId, matricule), réessai sur conflit.
- `getStudents` inclut l’inscription courante (`CURRENT_ENROLLMENT` : sans `leftAt`) : les événements `ENROLLMENT_*` invalident `CACHE.STUDENT` (liste + détail) — voir `enrollment/cache.ts`.
- Hors v1 : `medicalInfo`, `emergencyContact`, `userId` (compte élève).
- Suppression = soft delete, auditée.
