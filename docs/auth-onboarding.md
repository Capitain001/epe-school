# Authentification et parcours école

## Préparer l'inscription

Les nouveaux comptes ne peuvent pas utiliser directement l'endpoint Better Auth
`/api/auth/sign-up/email`. La création de compte est réservée aux parcours
`POST /api/register` et `POST /api/invitations/{token}/accept`; ces parcours
créent l'utilisateur et son compte Better Auth dans une transaction.

La création d'école provisionne les fonctions et permissions système ainsi qu'un
abonnement d'essai STARTER de 30 jours. Le plan actif `STARTER` doit exister
avant d'ouvrir l'inscription :

```powershell
bun run db:seed
```

## Limitation de débit Vercel

`POST /api/register` appelle `checkRateLimit('register', { request })` sur
Vercel. Dans les règles Firewall du projet, créez et publiez une règle de rate
limit avec l'identifiant `register`, limitée au chemin `/api/register`, par IP.
Un point de départ recommandé est cinq requêtes par heure et par IP.

La vérification échoue de façon fermée (HTTP 503) si l'appel au Firewall échoue.
En local, l'appel Vercel est ignoré; ce flux ne protège donc pas les déploiements
qui ne sont pas hébergés sur Vercel.

## Routes et interface

- `/register` crée un compte et une école, ouvre une session puis sélectionne
  l'école active.
- `/login` accepte une destination interne `?next=` et demande de choisir une
  école si le compte en possède plusieurs.
- `/invitation/{token}` vérifie l'invitation, lie un compte existant ou permet
  de créer un compte avec le courriel prévu par l'invitation.
- `/members/invite` crée un lien à copier ou partager; aucun courriel n'est
  envoyé tant qu'un canal email n'est pas configuré.

## Comptes créés par l'école : mot de passe, première connexion, suivi (étape 13)

- **Création directe d'un enseignant** (`createTeacherAction`) : `passwordMode` `GENERATED` (aléatoire, rendu une fois) ou `FIXED` (défini par l'école, jamais renvoyé). Dans les deux cas `User.mustChangePassword = true`.
- **Changement obligatoire** : tant que le drapeau est levé, `authAccess` (RPC, synchro) et le choix de l'école (`/api/session/active-school`) répondent 403 « Changement de mot de passe requis ». Seule `POST /api/session/change-password` lève le drapeau : mot de passe actuel exigé, nouveau mot de passe différent (8 à 128 caractères), et **toutes les autres sessions du compte sont fermées** (le mot de passe provisoire a pu servir ailleurs). Clients : `ChangePasswordScreen` (applications Tauri), page `/change-password` (web).
- **Suivi des connexions, côté serveur** : les hooks Better Auth `session.create.before/after` (`lib/auth.ts`) refusent la connexion d'un compte ou d'un appareil bloqué (403 + message), puis écrivent `UserDevice` + `UserSession` (appareil, IP, agent utilisateur). Si l'écriture échoue, la session est retirée. Le client annonce l'appareil par `x-device-*` ; sans ces en-têtes l'appareil est déduit de l'agent utilisateur.
- **Leviers de l'école** (droit `USER`) : voir les comptes et connexions (`getAccountActivityAction`, `getRecentLoginsAction`), couper une session (`revokeUserSessionAction`), bloquer/débloquer un appareil (`blockUserDeviceAction`, `unblockUserDeviceAction`), bloquer/débloquer un compte (`blockMemberAction`, `unblockMemberAction` : `UserSchool` `SUSPENDED` + sessions de l'école coupées). Garde-fous : pas d'action sur son propre compte ; les comptes ADMIN/DIRECTOR ne se bloquent pas depuis cet écran. Chaque action est journalisée dans `AuditLog` (`details.event`).
- Non couvert : tentatives de connexion échouées, verrouillage après essais, réinitialisation du mot de passe par l'école, réglage d'école pour imposer un mode par défaut.

