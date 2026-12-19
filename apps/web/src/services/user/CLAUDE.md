# User (user)

Service du modèle `User` : la **personne** (identité métier) — norme : skills/service-module-pattern/SKILL.md.

Une personne existe indépendamment de tout compte de connexion (élève du primaire, parent sans compte, enseignant pas encore
invité). Elle est créée EN PREMIER ; son compte éventuel est `AuthUser` (service `auth-user`, même id). Email, téléphone,
statut et mot de passe n'existent pas ici.

## Fichiers

| Fichier | Rôle |
|---------|------|
| `database/index.ts` | Barrel interne (non exporté) |
| `database/user.mutations.ts` | Création, mise à jour (avec projection du nom du compte), compensation |
| `database/user.queries.ts` | Prénom/nom d'une personne (accepte un client de transaction) |
| `avatar.policy.ts` | Règles pures de la photo (chemin versionné, type réel, poids) |
| `policy.ts` | Règles pures (mot de passe) |
| `server.ts` | Barrel server-only (autres services / modules) |
| `validation.ts` | Schéma Valibot de l'inscription (compte + prénom/nom) |
## Règles propres au service
- Prénom et nom sont obligatoires ; `sex`, `dateOfBirth`, `birthPlace` restent absents tant qu'on ne les connaît pas (pas de défaut).
- `updatePerson` réécrit `AuthUser.name` via `projectAuthUserName` quand un nom change : c'est la seule voie, dans la même transaction.
- `User.avatarUrl` est la seule source d'avatar de l'app (chemin storage relatif, jamais une URL). `setPersonAvatar` l'écrit ; fichiers et miroir Cloudinary vivent dans `lib/avatars/`, l'orchestration dans `modules/student/studentPhoto.ts` et `modules/avatar/readAvatar.ts`, les routes `app/api/{avatars,students}` ne font que du transport (voir `docs/passasion.md`).
- `deleteJustCreatedPerson` ne sert qu'à compenser une création qui a échoué dans la même requête.
