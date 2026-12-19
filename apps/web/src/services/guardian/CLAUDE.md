# Guardian (guardian)

Service du modèle `Guardian` (profil tuteur/parent global lié à `User`) — norme : `skills/service-module-pattern/SKILL.md`.

## Règles propres au service
- `Guardian` est global (sans `schoolId`) : toute lecture ou modification passe par le scope `children.some.student.schoolId`.
- La création (`modules/guardian/manageGuardian.ts`) crée en une transaction `User` + `Guardian` + `GuardianStudent` pour garantir la visibilité dans `schoolId`.
- Droits : `GUARDIAN` (`READ` / `CREATE` / `UPDATE`).
