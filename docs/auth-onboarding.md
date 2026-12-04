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
