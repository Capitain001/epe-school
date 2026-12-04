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
