# Service `cash-session`

## Responsabilité
Gestion des sessions de caisse (`CashSession`) par caissier et par école : ouverture, suivi des encaissements espèces rattachés, et clôture immuable avec calcul d'écart.

## Invariants
- Une session ouverte est caractérisée par `closedAt IS NULL` (aucune colonne `status`).
- Un caissier ne peut avoir qu'une seule session ouverte à la fois par école (vérifié dans `prisma.$transaction`). Dette SQL notée : index unique partiel sur `(schoolId, cashierId) WHERE "closedAt" IS NULL`.
- Clôture : `finalTheoreticalBalance = initialBalance + Σ Payment(cashSessionId = id, method = CASH, isCanceled = false)` et `difference = finalActualBalance - finalTheoreticalBalance` (calcul pur dans `policy.ts` en centimes entiers).
- Si `difference !== 0`, `notes` est obligatoire.
- Une session clôturée (`closedAt !== null`) est immuable.

## Permissions
- `CASH_SESSION / READ` : liste et session ouverte du caissier courant.
- `CASH_SESSION / CREATE` : ouverture.
- `CASH_SESSION / UPDATE` : clôture.
