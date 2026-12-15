# patch : 
school-people-timetable-step12.patch

# details 
Ce qui est fait

Backend (apps/web)

Service teacher : lecture, création et retrait.
Création directe : le compte et la fiche enseignant sont créés ensemble. Le mot de passe provisoire (12 caractères) est généré côté serveur et n'est renvoyé qu'une fois. Il n'est ni stocké en clair ni journalisé.
Un courriel déjà connu est refusé : il faut passer par une invitation, pour ne pas rattacher un compte tiers en silence.
Le retrait est refusé tant que l'enseignant a des créneaux. Il désactive aussi son accès à l'école.
Service timetable-slot : lecture (école ou classe), création, modification et retrait. La base n'interdit pas les chevauchements. Je les contrôle donc moi-même (classe, enseignant, salle, bords contigus autorisés), sous un verrou par école.
Les 7 actions sont ajoutées à l'allowlist RPC, qui passe à 52 actions. Les graphes de cache sont branchés, et j'ai ajouté les CLAUDE.md des deux services.
Les droits utilisés sont TEACHER pour les enseignants et TIMETABLE pour l'emploi du temps. Je retire un créneau avec le droit UPDATE, parce que la fonction « Scolarité » n'a pas DELETE sur TIMETABLE.

Application école (apps/desktop)

Une navigation Classes / Enseignants / Emploi du temps.
L'écran Enseignants : formulaire à plat, mot de passe provisoire affiché avec un bouton Copier, retrait en deux clics.
L'écran Emploi du temps : choix de la classe, ajout d'un créneau et liste par jour. Les matières sont celles de la classe si elles sont définies, et l'enseignant est pré-rempli depuis l'affectation classe × matière. Les erreurs de conflit viennent du serveur.

Limites à connaître
Les classes, matières et salles ne se créent toujours que dans l'interface web du serveur (/structure). Les écrans le disent quand elles manquent, mais l'application école ne peut pas encore les créer.
Pas de modification du nom ni du courriel d'un enseignant, et pas d'habilitations par matière.
Le mot de passe provisoire n'est pas forcé au changement à la première connexion.
Le verrou par école n'est testé que sur PGlite, pas sur un vrai Postgres.