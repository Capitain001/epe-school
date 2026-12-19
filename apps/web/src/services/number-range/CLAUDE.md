# NumberRange (number-range)

Service du modèle `NumberRange` (plages de numérotation hors ligne sans collision pour `RECEIPT` et `MATRICULE`) — norme : `skills/service-module-pattern/SKILL.md`.
- Contrainte SQL GiST (`60_sync.sql`) : aucun chevauchement par `(schoolId, sequence)`.
- `consumeNextFromRange` : repli automatique (alloue une nouvelle plage si celle de l'appareil est épuisée).
