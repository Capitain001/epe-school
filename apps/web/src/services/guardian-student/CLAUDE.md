# GuardianStudent (guardian-student)

Service du modèle `GuardianStudent` (lien parent/tuteur ↔ élève + 3 droits distincts) — norme : `skills/service-module-pattern/SKILL.md`.

## Règles propres au service
- `GuardianStudent` ne porte pas de `schoolId` propre : toutes les lectures et écritures sont scopées par `student.schoolId` (`deletedAt: null`).
- Trois droits distincts et indépendants : `isFinancialResponsible`, `canPickUp`, `hasLegalCustody` (en plus de `isPrimary` et `relationship`).
- Droits : `GUARDIAN` (`READ` / `CREATE` / `UPDATE` / `DELETE`).
