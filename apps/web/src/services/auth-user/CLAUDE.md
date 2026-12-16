# AuthUser (auth-user)

Service du modèle `AuthUser` (schéma Postgres `auth`) — norme : skills/service-module-pattern/SKILL.md.

`AuthUser` est le **compte de connexion**, extension 1-1 optionnelle de la personne `User` : sa clé primaire EST la clé
étrangère (`AuthUser.id = User.id`). Un compte ne naît que pour une personne existante (la FK refuse l'orphelin) ;
supprimer la personne emporte le compte, supprimer le compte ne touche jamais la personne ni son historique.
Email, téléphone, `status` et `mustChangePassword` n'existent que sur le compte.

## Fichiers

| Fichier | Rôle |
|---------|------|
| `database/auth-user.mutations.ts` | Création (tx), projection du nom, compensation, drapeau « mot de passe à changer » |
| `database/auth-user.queries.ts` | Existence d'un compte par email |
| `database/index.ts` | Barrel interne (non exporté) |
| `policy.ts` | Règle pure : format de la projection `name` |
| `server.ts` | Barrel server-only (autres services / modules) |
## Règles propres au service
- `AuthUser.name` est une **projection à sens unique profil → auth** : écrite ici uniquement (`createAuthUser`, `projectAuthUserName`), jamais saisie ni lue par l'app métier. `image` n'est ni écrite ni lue : l'avatar vit sur `User.avatarUrl`.
- `projectAuthUserName` est appelée par le service `user` quand un prénom/nom change ; elle ne fait rien pour une personne sans compte.
- Better Auth ne crée jamais de compte (`disableSignUp`) : les comptes viennent de `modules/registration/createAccount` ; ses ids `Session` / `Account` / `Verification` sont générés par la base (`advanced.database.generateId = false`).
- `Session`, `Account`, `Verification` restent à Better Auth ; la lecture/coupure des sessions est dans le service `session`.
