# étape 13 
patch : access-tracking-step13.patch
git apply access-tracking-step13.patch
99781015
# details
Ce que fait l'étape 13

Mot de passe : à la création d'un enseignant, l'école choisit « généré » (rendu une seule fois) ou « défini par l'école » (jamais renvoyé).
Changement obligatoire : dans les deux cas, l'enseignant doit choisir un nouveau mot de passe à sa première connexion. Tant qu'il ne l'a pas fait, il est bloqué (403) sur les appels de l'application, la synchro et le choix d'école. Le changement ferme aussi ses autres sessions.
Suivi côté serveur : chaque connexion est enregistrée automatiquement (appareil, IP, agent utilisateur, heure), quel que soit le client. Si l'enregistrement échoue, la session est retirée.
Écran « Accès » (application école) : comptes avec première et dernière connexion, et mot de passe encore provisoire. Connexions récentes (première connexion, nouvel appareil, connexion ordinaire) avec détails : heure exacte, IP, appareil. Actions : déconnecter une session, bloquer un appareil, bloquer un compte. Les comptes ADMIN et DIRECTOR ne peuvent pas être bloqués depuis cet écran, ni son propre compte.
Page web /change-password, et message clair si le compte ou l'appareil est bloqué.

Vérifié

Le scénario de bout en bout passe 51 contrôles sur 51 avec un hub PGlite : modes de mot de passe, changement forcé, première connexion et nouvel appareil, révocation, blocage, isolation entre écoles. Il passe aussi sur une base de hub créée avant la migration.
tsc est vert sur web, desktop, teacher et client, et les tests unitaires passent.
J'ai rédigé de nouveau ce scénario de test : il compte 51 contrôles au lieu des 59 de la session précédente. Il couvre les mêmes flux.

Non vérifié

Les écrans dans une fenêtre Tauri et le formulaire /change-password dans un navigateur.
Postgres réel et Windows.
vite build et next build, parce que les polices Google sont bloquées dans ce bac à sable.