# T1d-suite — Réplication des lignes hub → cloud (plan de cadrage)

> Statut : **Implémenté et vérifié (Lots 1 à 5 livrés le 21 déc. 2026 ; reste éventuel : écran UI desktop/web pour la saisie du code d'enrôlement au-dessus de `/api/hub/cloud-link` et `/api/hub/enrollments`).**
> **Contexte : développement pur** (comme `sync-v2.md` et `t2.md`) : pas de production, pas de rétrocompatibilité, pas de migration de données.
> Base : `sync-v2.md` §6 (D16 à D20), `t2.md` §4 (T2b livré : octets, boucle, purge), `hubReplicator.ts` (squelette), `POST /api/sync/replicate` (reçoit mais n'applique rien), `lib/hub/identity.ts` (clé Ed25519 du hub, T1c), `modules/founder/founderOverview.ts` (vue fondateur existante).

## 1. Pourquoi un cadrage

Le squelette envoie `pullSyncChanges` au cloud. Or cette projection est faite pour la base SQLite de `apps/teacher` : colonnes allégées, tables parentes absentes. Appliquée telle quelle sur le Postgres du cloud, elle échoue sur les clés étrangères ou y écrit des lignes tronquées. D17 (« même protocole, pas de second protocole ») reste vrai pour **le transport** (journal `SyncChange`, curseur, lots idempotents, accusé) ; il ne l'est pas pour **la projection** : il en faut une seconde, complète. Ce plan fixe le graphe des entités (§2), l'ordre de livraison et les contraintes SQL (§3), l'authentification du hub (§4), `RESET` (§5), la boucle (§6) et les lots (§7).

## 2. Graphe des entités répliquées

Fermeture, par clés étrangères, des 13 entités déjà journalisées (`REPLICATION_SYNC_ENTITIES`), vérifiée sur `prisma/schemas/*.prisma`. `?` = parent facultatif. **Niveau** = rang de livraison (§3).

| Niveau | Entité | Parents | Journal aujourd'hui |
|---|---|---|---|
| 0 | `Organization`, `School` | — | **non** : créés côté cloud par le provisionnement (§4.3), jamais répliqués |
| 0 | `UserSchool` | `User`, `School` | **non** : les accès cloud (ADMIN / fondateur) sont provisionnés côté cloud, jamais écrasés par la réplication ni supprimés par un `RESET` |
| 1 | `User` | — | non (**global : sans `schoolId`**, lié à l'école par `UserSchool ∪ Student ∪ Teacher`) |
| 1 | `AcademicYear`, `Cycle`, `Series`, `Subject`, `Room`, `TimePeriod` | `School` | `AcademicYear`, `Subject`, `TimePeriod` oui ; `Cycle`, `Series`, `Room` non |
| 2 | `GradeLevel` | `Cycle` | non |
| 2 | `Teacher`, `Student` | `User` | non |
| 2 | `Term` | `AcademicYear` | oui |
| 3 | `Classroom` | `AcademicYear`, `GradeLevel`, `Series?`, `Teacher?` | oui |
| 4 | `Enrollment` | `Student`, `Classroom` | oui |
| 4 | `ClassSubject` | `Classroom`, `Subject`, `Teacher?` | oui |
| 4 | `TimetableSlot` | `Classroom`, `Subject`, `Teacher`, `Room?`, `TimePeriod` | oui |
| 4 | `ClassCouncil`, `Evaluation` | `Classroom`, `Term` (+ `Subject` pour `Evaluation`) | oui |
| 5 | `Grade` | `Evaluation`, `Enrollment` | oui |
| 5 | `Attendance` | `Enrollment`, `TimetableSlot`, `User` | oui |
| 5 | `Document` | `User?` (rattachement polymorphe sans FK) | oui (T2b) |

À ajouter au journal : `User`, `Teacher`, `Student`, `Cycle`, `GradeLevel`, `Series`, `Room` (7 déclencheurs). Règles de forme :

- **Projection complète** (`projectEntitiesForReplication`) : liste blanche explicite de colonnes scalaires par entité (jamais « toutes les colonnes » par défaut ; audit des données sensibles au lot 2), sérialisées sans perte (dates ISO, `BigInt` et `Decimal` en chaîne, `Json` tel quel). Elle ne remplace pas `projectEntitiesBatch`, qui reste la projection allégée de `apps/teacher` ; les deux listes (`TEACHER_SYNC_ENTITIES`, `REPLICATION_SYNC_ENTITIES`) restent séparées.
- **Registre unique** par entité : modèle Prisma, niveau, suppression logique ou dure, clé d'unicité, liste blanche de colonnes. Les politiques pures (ordre, sérialisation, contrôle d'un lot) s'écrivent là et se testent sans base.
- **`User` n'a pas de `schoolId`, et les élèves n'ont pas de `UserSchool`** (séparation personne / compte) :
  - À la **création**, `INSERT INTO "User"` a lieu avant `Student` / `Teacher` / `UserSchool` : les déclencheurs `AFTER INSERT OR UPDATE` sur `Student`, `Teacher` et `UserSchool` (ainsi que `Attendance.recordedById` et `Document.uploadedById` si l'auteur n'y figure pas encore) appellent donc `sync_touch('User', NEW."schoolId", NEW."userId", 'UPSERT')`.
  - À la **modification** de `User` (`AFTER UPDATE`), le déclencheur propage `sync_touch('User', schoolId, NEW."id", 'UPSERT')` à l'union distincte des `schoolId` de `UserSchool ∪ Student ∪ Teacher`.
  - On ne réplique que les colonnes de profil autorisées ; le schéma `auth` (comptes, mots de passe, sessions) ne quitte **jamais** le hub.
- **Finance (D20 — Q2 actée)** : on ne réplique **pas** les 10 modèles finance (`Payment`, `StudentFee`, `PaymentAllocation`, etc.). Le hub calcule et pousse un **agrégat par école** (`SchoolMetricsSnapshot` : effectifs actifs, encaissements, impayés, date de calcul) dans le flux de réplication ; cela évite d'exposer les lignes financières nominatives sur le cloud et d'y rejouer les triggers finance (`55_finance.sql`).

## 3. Ordre de livraison, clés étrangères et contraintes SQL cloud

Les clés étrangères restent actives côté cloud (Q1 actée : même schéma Prisma et mêmes migrations que le hub, pas de divergence DDL).

Le journal garde **une ligne par entité**, au `seq` de sa dernière modification. Un parent modifié après la création de son enfant passe donc **après** lui dans l'ordre des `seq` : livrer naïvement par `seq` croissant viole les clés étrangères côté cloud.

### 3.1 Stratégie de livraison sans violation FK

- **Régime normal (delta incrémental ≤ 500 changements)** : une **seule lecture MVCC** (`SELECT ... FROM "SyncChange" WHERE "schoolId" = $1 AND "seq" > $2`) capture tout le delta cohérent en un instantané unique ; le hub trie les changements en mémoire par niveaux **1 → 5** et envoie **un seul lot atomique** appliqué dans une transaction côté cloud. Aucun parent créé ou modifié ne peut manquer.
- **Gros rattrapage / `RESET` (> 500 changements)** : pagination par niveaux **1 → 5** avec un curseur par niveau (`tier` ajouté à `ReplicationCursor`, clé unique `(schoolId, hubId, target, tier)`), avancé uniquement après accusé explicite (D18). Avant d'envoyer une page d'un niveau `L > 1`, si `SyncCursor.lastSeq` a avancé depuis la lecture du niveau `L - 1`, le réplicateur re-draine d'abord les niveaux `1 .. L - 1` afin qu'aucun parent créé ou mis à jour pendant le rattrapage ne manque côté cloud.
- **Suppressions** : les lignes à suppression logique (`deletedAt`) sont répliquées en **mise à jour de `deletedAt`**, jamais en `DELETE`. Les suppressions dures (`Grade`, `Attendance`, référentiels sans `deletedAt`) sont appliquées **du niveau le plus haut au plus bas (5 → 1)**.
- **Idempotence** : chaque lot reste idempotent via `SyncReceipt(schoolId, deviceId = hubId, clientMutationId = batchId)`.

### 3.2 Garde-fous sur les triggers et contraintes SQL côté cloud

Le cloud exécute les mêmes scripts `post-migrate/*.sql` que le hub. Quatre points doivent être gérés explicitement dans l'applicateur de `POST /api/sync/replicate` :

1. **Pas de re-journalisation sur le cloud** : `sync_touch` (`80_sync_journal.sql`) sort immédiatement si `current_setting('epe.skip_sync_journal', true) = 'on'`. La transaction d'application côté cloud pose `SET LOCAL epe.skip_sync_journal = 'on'` afin de ne jamais alimenter `SyncChange` / `SyncCursor` sur le cloud.
2. **Année courante unique (`30_academic.sql`, `academic_year_one_current_per_school_idx`)** : lors d'une bascule d'année courante, appliquer les `AcademicYear` avec `isCurrent = false` **avant** ceux avec `isCurrent = true`.
3. **Inclusion années ↔ trimestres (`30_academic.sql`, `zz_trigger_check_year_contains_terms` / `zz_trigger_check_term_within_year`)** : si un lot modifie à la fois des dates d'`AcademicYear` et de `Term` (ex. rétrécissement d'une année), un `UPDATE` d'`AcademicYear` avant `Term` échoue. L'applicateur doit tolérer ces transitions dans la transaction (ex. élargissement temporaire ou mise à jour des `Term` concernés avant rétrécissement, ou réconciliation en deux temps).
4. **Contraintes d'exclusion et d'unicité sur `TimePeriod` / `AcademicYear` / `Term` (`30_academic.sql`, `40_timetable.sql`)** : décaler ou permuter deux créneaux horaires (`no_time_period_overlap`, `@@unique([schoolId, order])`, `@@unique([schoolId, label])`) ou deux plages de dates ligne par ligne peut provoquer une collision transitoire ; les lots contenant plusieurs mises à jour sur ces tables doivent appliquer une passe de dégagement/remplacement propre dans la même transaction.

## 4. Authentification du hub vers le cloud

### 4.1 Requête signée Ed25519 (remplace la session utilisateur — Q3 actée)

`POST /api/sync/replicate` utilise aujourd'hui `authAccess()` (session Better Auth). Un hub n'a pas de session utilisateur. Chaque requête porte :

- `x-hub-id`, `x-hub-timestamp` (ms), `x-hub-signature` (hex, Ed25519 avec `hub-key.pem` introduit en T1c) ;
- message signé : `epe-hub-replicate:v1:<hubId>:<schoolId>:<timestamp>:<sha256(corps)>`.

Le préfixe diffère de `epe-hub-identity:v1:` (défi d'appairage LAN de `identity.ts`) pour isoler les deux protocoles. Le cloud refuse un horodatage hors de ±5 minutes et un corps dont l'empreinte ne correspond pas. **Pas de table de nonces** : un rejeu dans la fenêtre est inoffensif car le lot est idempotent (`SyncReceipt` répond `replayed: true` sans rien appliquer) ; au-delà de la fenêtre, il est refusé.

### 4.2 Enrôlement du hub (anti-spam par code jetable)

Deux tables côté cloud :
- `HubEnrollmentCode` : `schoolId`, `codeHash` (SHA-256), `createdById`, `expiresAt` (15 min), `usedAt`.
- `HubEnrollment` : `schoolId`, `hubId`, `publicKeyHex`, `fingerprint`, `status` (`PENDING`, `ACTIVE`, `REVOKED`), `enrolledAt`, `lastSeenAt`, `revokedAt` ; unique `(schoolId, hubId)`.

Parcours :
1. Un **ADMIN de l'école**, connecté au cloud (session normale), génère un **code d'enrôlement jetable** (valide 15 min, lié côté cloud à sa `schoolId`).
2. Sur le hub, l'administrateur saisit ce code ; le hub envoie `POST /api/hub/enroll` signé avec `{ code, hubId, publicKeyHex, signature }` (aucun `schoolId` libre sur un endpoint public, donc aucun spam possible).
3. Le cloud valide le code (non expiré, non utilisé) et la signature, lie la `schoolId` du code et enregistre `HubEnrollment` (`PENDING` avec affichage du `shortCode` à confirmer par l'ADMIN, puis passage à `ACTIVE`).
4. Révocation par l'ADMIN : les requêtes suivantes sont refusées (401) ; le hub arrête sa boucle au premier refus et le signale.

Un seul hub `ACTIVE` par école (D16) ; un second enrôlement exige la révocation du premier.

### 4.3 Configuration et provisionnement (Q5 actée)

- Côté hub : `EPE_CLOUD_URL` (`https:` obligatoire, `http:` toléré seulement sur `localhost` / `127.0.0.1` / `[::1]`, même garde que `parseS3Endpoint`). Sans variable valide, aucune boucle cloud.
- `Organization` et `School` existent déjà côté cloud (provisionnement préalable de l'école sur le cloud). Le hub n'en crée jamais ; tout lot pour une école sans enrôlement `ACTIVE` est refusé.
- Aucun nouveau secret à stocker côté hub : la clé privée reste dans `hub-key.pem` ; l'état de réplication vit dans `ReplicationCursor` (`target` = URL cloud) et `DocumentFileReplication` (T2b).

## 5. `RESET`

Déclenché quand le hub est recréé (`hubLastSeq < lastReplicatedSeq`, D18) ou à la demande d'un ADMIN. Le premier lot porte `reset: true`.

1. Le cloud vérifie que l'enrôlement est `ACTIVE`, puis, **dans une transaction par école** avec `SET LOCAL epe.skip_sync_journal = 'on'` : supprime les lignes de cette école des tables répliquées **du niveau le plus haut au plus bas (5 → 1)** (aucune violation de clé étrangère, aucune autre école touchée), remet les curseurs de niveau à 0 et enregistre le reçu.
2. **`User` et `UserSchool` ne sont jamais supprimés par un `RESET`** : `User` est global (peut appartenir à une autre école) et `UserSchool` porte les accès cloud des ADMIN / fondateurs. Les utilisateurs orphelins sont inoffensifs.
3. Condition de sûreté : le cloud n'écrit rien d'autre pour une école à hub actif (D16). Les tables qui référencent des entités répliquées sans l'être elles-mêmes sont donc vides côté cloud ; si une table devient répliquée, elle entre dans la liste de suppression du `RESET`.
4. Pendant la ré-réplication, la vue fondateur affiche la fraîcheur (`lastAckAt`) et un état « synchronisation en cours » plutôt qu'un chiffre partiel trompeur.

## 6. Boucle planifiée du hub

- `startCloudReplicationLoop` (hub PGlite seulement, même `startSingleFlightInterval` que T2b, intervalle 30 s + un tour immédiat au démarrage, inactive sans `EPE_CLOUD_URL` ni enrôlement `ACTIVE`).
- Un tour par école liée :
  1. `pushHubChangesToCloud` (signature Ed25519, livraison par niveaux §3, accusé par niveau) ;
  2. envoi de l'agrégat finance par école (`SchoolMetricsSnapshot`) ;
  3. **coordination avec T2b** : si le tour a répliqué des lignes `Document`, déclencher `runNow()` sur le handle single-flight unique de `startFileReplicationLoop` (`instrumentation.ts`) plutôt que d'exécuter `replicateDocumentFiles` en parallèle (zéro course sur `DocumentFileReplication`).
- Reprise : `computeReplicationBackoffMs` (1 s à 5 min, D18), compteur d'échecs conservé par école ; `401` ou `403` = arrêt sans réessai (enrôlement révoqué), `409` = école différente signalée.

## 7. Découpage en lots

| Lot | Contenu | Dépend de |
|---|---|---|
| 1 | Politiques pures et tests : registre des entités / niveaux / listes blanches de colonnes, algorithme de livraison (§3.1) et ordre des contraintes (§3.2), sérialisation sans perte, signature Ed25519 et fenêtre ±5 min, plan de `RESET`, calcul de l'agrégat finance | — |
| 2 | Journal & projections : garde `epe.skip_sync_journal` dans `sync_touch` ; 7 déclencheurs (`95_…`) dont propagation `User` via `Student` / `Teacher` / `UserSchool` ; colonne `tier` sur `ReplicationCursor` ; `projectEntitiesForReplication` (liste blanche auditée) | 1 |
| 3 | Cloud : `HubEnrollmentCode`, `HubEnrollment`, génération du code par ADMIN, `POST /api/hub/enroll`, activation/révocation, vérification Ed25519, applicateur `POST /api/sync/replicate` (upserts par niveau, gestion `30_academic.sql`/`40_timetable.sql`, suppressions dures 5→1, `RESET` sans toucher `User`/`UserSchool`), stockage `SchoolMetricsSnapshot` | 1, 2 |
| 4 | Hub : réplicateur signé par niveaux, envoi d'agrégat, `startCloudReplicationLoop` coordonné avec le handle single-flight de `startFileReplicationLoop`, écran de lien au cloud (saisie code, affichage `shortCode`, état) | 3 |
| 5 | Vue fondateur D20 : adapter `modules/founder/founderOverview.ts` pour lire `SchoolMetricsSnapshot` (au lieu de `Payment`/`StudentFee`/`PaymentAllocation`), afficher l'état « synchronisation en cours », et aligner le contrôle de rôle (`FOUNDER` / `ADMIN` / `DIRECTOR`) | 3, 4 |

Tests d'intégration prévus (PGlite pour le hub **et** le « cloud », comme `documentReplicationDb.test.ts`) : parent modifié après son enfant, création d'un élève sans `UserSchool`, bascule d'`AcademicYear.isCurrent`, rétrécissement d'année + `Term`, décalage de `TimePeriod`, lot interrompu, rejeu idempotent, `RESET` sans effet sur une autre école ni sur le `UserSchool` de l'ADMIN cloud, hub révoqué, signature falsifiée, horodatage périmé et code d'enrôlement expiré/déjà utilisé.

## 8. Décisions actées (21 déc. 2026)

- **Q1 — Clés étrangères sur le cloud** : **conservées** ; livraison par niveaux (§3.1) + gestion des contraintes SQL (§3.2).
- **Q2 — Finance (D20)** : **agrégats par école** (`SchoolMetricsSnapshot`) calculés sur le hub et poussés vers le cloud ; pas de réplication des 10 tables finance.
- **Q3 — Authentification hub ↔ cloud** : **requêtes signées Ed25519** (`hub-key.pem`) + **code d'enrôlement jetable** émis par un ADMIN côté cloud (§4).
- **Q4 — Périmètre `User`** : profils des personnes liées à l'école via **`UserSchool ∪ Student ∪ Teacher`** (schéma `auth` jamais répliqué).
- **Q5 — Provisionnement** : **école créée sur le cloud avant l'enrôlement** du hub (§4.3).
