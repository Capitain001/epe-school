# Student (student)

Service du modèle `Student` — norme : skills/service-module-pattern/SKILL.md.

## Fichiers

| Fichier | Rôle |
|---------|------|
| `actions/index.ts` | Barrel exports des actions |
| `actions/student.mutations.ts` | Création, modification, suppression (permission STUDENT) |
| `actions/student.queries.ts` | Lectures exposées (liste, détail) |
| `cache.ts` | `STUDENT_GRAPH` : événements → tags |
| `constants.ts` | Libellés FR (sexe, statut) |
| `database/index.ts` | Barrel interne (non exporté) |
| `database/student.mutations.ts` | Écritures Prisma, génération du matricule avec réessai |
| `database/student.queries.ts` | Lectures Prisma cachées + dernier matricule |
| `database/student.select.ts` | Fichier interne |
| `generated.types.ts` | Types générés automatiquement (DTOs de lecture) |
| `index.ts` | Point d'entrée du service (export actions + types) |
| `policy.ts` | Règle pure : séquence de matricule |
| `server.ts` | Fichier interne |
| `types.ts` | DTOs et types du domaine |
| `validation.ts` | Schémas Valibot |
## Règles propres au service
- Le matricule est généré à l’admission (`policy.ts` + `registerStudent`), jamais saisi ni modifiable ; unicité (schoolId, matricule), réessai sur conflit.
- `getStudents` inclut l’inscription courante (`CURRENT_ENROLLMENT` : sans `leftAt`) : les événements `ENROLLMENT_*` invalident `CACHE.STUDENT` (liste + détail) — voir `enrollment/cache.ts`.
- Un dossier élève = une personne (`User`) : prénom, nom, sexe et naissance vivent sur la personne, jamais sur `Student`. Les DTO les remontent à plat (`flattenStudentIdentity`).
- Admission et modification touchent deux modèles : `modules/student/manageStudent.ts` (`registerStudent`, `editStudent`) les écrit dans une même transaction.
- Sexe inconnu = `null`, jamais de valeur par défaut. Le compte de connexion (`AuthUser`) est optionnel.
- Hors v1 : `medicalInfo`, `emergencyContact`, compte de connexion élève.
- Suppression = soft delete, auditée.
