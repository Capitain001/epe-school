# Test d'inscription et d'authentification

Test local exécuté sur `http://localhost:3000` avec la base Neon configurée dans
`DATABASE_URL`.

| Vérification | Résultat |
| --- | --- |
| Création du compte et de l'école | HTTP 201 |
| Connexion Better Auth | HTTP 200 |
| Sélection de l'école active | HTTP 200 |
| Session authentifiée | Oui |

Compte de test créé dans Neon :

- Email : `qa-1748@example.com`
- Mot de passe : `Test1234!`
- École : `Ecole QA`

Le premier email de test était long parce qu'un identifiant aléatoire complet
avait été ajouté pour éviter les doublons. Ce nouvel essai emploie des valeurs
plus courtes.

## Test du hub local PGlite (`tauri:dev` / sidecar embarqué)

Exécuté contre le sidecar embarqué (`apps/desktop/src-tauri/resources/hub`) sur
la base PGlite locale (`%APPDATA%\io.epe.school\hub\data`) avec l'origine dev
`http://localhost:1420`.

Compte de test vérifié dans la base PGlite locale :

- Email : `test@gmail.com`
- Mot de passe : `12345678`
- École : `Ecole Test` (`id`: `a1c431ac-b3f6-4f20-9418-22f8c98c24a3`, rôle `ADMIN`)
- Données de démo (`seed:demo test@gmail.com`) : classe `6e A`, 5 élèves, 5 séances (lundi → vendredi)

*(Note : le compte `qa-1748@example.com` / `Ecole QA` est également présent dans la base locale, mais les données de démo ont été chargées sur `test@gmail.com` / `Ecole Test`.)*

| Vérification | Résultat |
| --- | --- |
| Preflight CORS `OPTIONS /api/auth/sign-in/email` (`Origin: http://localhost:1420`) | HTTP 204 (`Access-Control-Allow-Origin` + `Access-Control-Expose-Headers: set-auth-token`) |
| Connexion Better Auth (`POST /api/auth/sign-in/email`) | HTTP 200 (`set-auth-token` présent) |
| Liste des écoles (`GET /api/session/active-school`) | HTTP 200 (`Ecole Test`) |
| Sélection de l'école active (`POST /api/session/active-school`) | HTTP 200 |
| RPC classes (`POST /api/rpc/getClassroomsAction`) | HTTP 200 (classes `3` et `6e A`) |
| Synchro appel (`GET /api/sync/roster`) | HTTP 200 (5 séances, 5 élèves) |
