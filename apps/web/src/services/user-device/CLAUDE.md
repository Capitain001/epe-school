# UserDevice (user-device)

Service du modèle `UserDevice` : appareil persistant d'un compte — norme : skills/service-module-pattern/SKILL.md.

## Règles propres au service
- Les clients annoncent `x-device-id` (généré une fois et conservé sur l'appareil), `x-device-os`, `x-device-type`, `x-device-app`. Sans identifiant, l'appareil est déduit de l'agent utilisateur.
- ⚠ Ces valeurs viennent du client : elles servent à repérer et trier les appareils, pas à prouver une identité. Le vrai verrou reste le blocage du compte (`UserSchool` suspendu).
- Un appareil bloqué (`revokedAt`) voit ses sessions coupées et ne peut plus ouvrir de session pour ce compte. Le blocage est propre à un compte (clé `userId` + `deviceId`).

## Fichiers

| Fichier | Rôle |
|---------|------|
| `actions/index.ts` | Barrel exports des actions |
| `actions/user-device.mutations.ts` | Écritures serveur (Validation + AuthGuard) |
| `database/index.ts` | Barrel interne (non exporté) |
| `database/user-device.mutations.ts` | Requêtes Prisma (tryConstraint + invalidateEvent) |
| `database/user-device.queries.ts` | Requêtes Prisma (lectures avec cache) |
| `index.ts` | Point d'entrée du service (export actions + types) |
| `policy.ts` | Règles d'autorisation métier |
| `server.ts` | Fichier interne |
| `types.ts` | DTOs et types du domaine |
| `validation.ts` | Schémas Valibot |
