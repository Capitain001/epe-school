# Service `expense-category`

## Responsabilité
Gestion des catégories de dépenses (`ExpenseCategory`) par école : CRUD + soft delete.

## Invariants
- Unicité du `name` par école insensible à la casse (`deletedAt: null`) vérifiée au service. Dette SQL notée : index unique partiel sur `(schoolId, lower(name)) WHERE "deletedAt" IS NULL`.
- Soft delete refusé si des dépenses actives (`deletedAt: null`) y sont rattachées.

## Permissions
- `EXPENSE / READ | CREATE | UPDATE | DELETE`.
