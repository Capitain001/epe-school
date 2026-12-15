# UserSession (user-session)

Service du modèle `UserSession` : historique des connexions, une ligne par session ouverte — norme : skills/service-module-pattern/SKILL.md.

## Règles propres au service
- Le suivi est écrit côté serveur par le hook Better Auth `session.create.after` (`modules/login-tracking/recordLogin.ts`) : aucune connexion n'échappe à l'école, quel que soit le client. Si l'écriture échoue, la session créée est retirée (pas de connexion sans trace).
- Une connexion est visible par une école si `schoolId` est cette école, ou si elle n'est pas encore rattachée (`null`) et que l'utilisateur est membre. Le rattachement se fait au choix de l'école (`/api/session/active-school`).
- État calculé à la lecture : `REVOKED` (coupée par l'école ou par un changement de mot de passe, avec motif), `ACTIVE` (session d'authentification encore valide), sinon `ENDED` (déconnexion, expiration).
- Type : `FIRST_LOGIN` (première connexion du compte), `NEW_DEVICE` (première connexion sur cet appareil), `LOGIN`.
- Lectures non cachées (suivi en direct). Aucun secret n'est stocké : ni mot de passe, ni jeton.
- ⚠ `lastActivityAt` n'est mis à jour qu'au choix de l'école, pas à chaque appel.

## Fichiers

| Fichier | Rôle |
|---------|------|
| `actions/index.ts` | Barrel exports des actions |
| `actions/user-session.mutations.ts` | Écritures serveur (Validation + AuthGuard) |
| `actions/user-session.queries.ts` | Lectures serveur exposées au frontend |
| `database/index.ts` | Barrel interne (non exporté) |
| `database/user-session.mutations.ts` | Requêtes Prisma (tryConstraint + invalidateEvent) |
| `database/user-session.queries.ts` | Requêtes Prisma (lectures avec cache) |
| `index.ts` | Point d'entrée du service (export actions + types) |
| `policy.ts` | Règles d'autorisation métier |
| `server.ts` | Fichier interne |
| `types.ts` | DTOs et types du domaine |
| `validation.ts` | Schémas Valibot |
