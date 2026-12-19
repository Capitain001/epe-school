une partie de T1 est fait initialament dans le projet


**Déjà fait**

| Brique | Où |
|---|---|
| Hub école embarqué (PGlite), supervisé par un sidecar | `crates/lan-host`, étapes 5, 7, 8 |
| Découverte du hub par balise UDP (identifiant du hub, port) | `crates/lan-discovery`, étape 6 |
| Identité persistante du hub (`hub-id`, `hub-secret`) | `lan-host::identity` |
| Jeton de session dans le coffre du système | étape 9 |
| Base locale SQLite avec outbox d'appel, migrations versionnées, envoi par lots | `packages/local-db`, étape 10 |
| Application enseignant avec appel en ligne et hors ligne | `apps/teacher`, étape 11 |
| Idempotence des rejeux, par `(schoolId, deviceId, clientMutationId)` | `SyncReceipt`, intégré dans `POST /api/sync/attendance` |
| Rejet motivé et dernier écrivain gagnant pour l'appel (`base_updated_at` / `server_updated_at`) | `applyAttendanceOperation` |
| Attribution de plages de numéros disjointes pour le hors ligne | `number-range` |
| Purge des journaux d'idempotence (90 j) | `maintenance:purge` |

La passation fixe aussi des décisions d'architecture que je reprends telles quelles :
- Le hub fait foi pendant une coupure Internet.
- Les enseignants ne font hors ligne que l'appel, les notes et la consultation des effectifs.
- Les inscriptions, paiements et emplois du temps restent réservés au hub.

**Reste à faire pour T1**

| Manque | Constat dans le code |
|---|---|
| Journal `seq` et pull `since=seq` | Rien n'existe. `GET /api/sync/roster` renvoie un instantané par date, pas un flux incrémental. |
| Notes hors ligne | Aucune table locale ni opération de synchro pour les notes. La base locale ne gère que l'appel. |
| Repli hub → cloud | Le client pousse vers le premier hub joignable, mais aucun protocole de réconciliation hub ↔ cloud n'est codé. |
| Retrouver le hub par son identifiant quand son IP change | Listé « à faire » dans la passation. La session garde l'adresse IP. |
| Chiffrement de la base locale | Listé « à décider » (SQLCipher). |
| Vue fondateur multi-sites | Pas commencée. |



**T1-suite que je propose d'écrire**, dans cet ordre :
1. **T1a — Journal `seq` et pull incrémental**, qui remplace l'instantané par date et sert de base à tout le reste.
2. **T1b — Notes hors ligne** (table locale, outbox, règles `isLocked` / `maxScore`), qui réutilise ce qui marche pour l'appel.
3. **T1c — Reconnexion par `hub_id`** et décision SQLCipher.
4. **T1d — Réconciliation hub ↔ cloud** et vue fondateur, en dernier : c'est le plus lourd, et il sert surtout aux écoles multi-sites.



# T1 — Synchro avancée, notes hors ligne & reconnexion (plan d'architecture)

> Statut : **Proposé — à valider par le propriétaire.**
> **Contexte : développement pur.** Aucune donnée de production n'existe ni ne doit être envisagée : pas de rétrocompatibilité d'API, pas de migration de données, pas de période de transition. On remplace, on ne fait pas coexister ; les bases de développement se recréent.
> Base : état de `main` au 19 déc. 2026 (`docs/passasion.md`, étapes 1–16 + lot A + Phase 3).
> Ce plan est un **T1-suite** : il complète ce qui existe, il ne le remplace pas.

## 1. Point de départ (déjà livré — à ne pas refaire)

| Brique | Emplacement |
|---|---|
| Hub école embarqué (PGlite), sidecar supervisé, identité persistante `hub-id` / `hub-secret` | `crates/lan-host` |
| Découverte du hub par balise UDP (id du hub, port) | `crates/lan-discovery` |
| Jeton de session dans le coffre OS | `crates/tauri-client`, `session_token.rs` |
| Base locale SQLite (`rusqlite`), migrations versionnées (`PRAGMA user_version`), outbox | `crates/local-sqlite`, `packages/local-db` |
| Poussée de l'appel par lots + rejeu idempotent (`SyncReceipt` sur `(schoolId, deviceId, clientMutationId)`) | `POST /api/sync/attendance` |
| Concurrence optimiste de l'appel (`baseUpdatedAt` vs `updatedAt`, rejet motivé) | `modules/attendance-sync/applyAttendanceOperation.ts` |
| Plages de numéros disjointes (reçus, matricules) | `number-range` |
| Purge des journaux d'idempotence (90 j) | `maintenance:purge` |

Décisions déjà actées (reprises telles quelles) : le **hub fait foi** pendant une coupure Internet ; hors ligne, l'enseignant ne fait que **appel, notes, consultation des effectifs** ; inscriptions, paiements, emplois du temps = **hub uniquement** ; conflits : dernier écrivain par champ pour les fiches, **rejet motivé** pour les règles métier, paiements en **ajout seul**.

## 2. Manques à combler

| # | Manque | Constat |
|---|---|---|
| a | Pull incrémental | `GET /api/sync/roster` renvoie un instantané par date : pas de curseur, tout est renvoyé à chaque cycle |
| b | Notes hors ligne | Aucune table locale ni opération de synchro pour `Evaluation` / `Grade` |
| c | Reconnexion quand l'IP du hub change | La session garde l'IP ; `hub_id` n'est pas utilisé côté client |
| d | Base locale non chiffrée | Décidé : SQLCipher (D15) |
| e | Repli hub → cloud, vue fondateur | Rien de codé |

Découpage en **quatre sous-lots livrables séparément** : T1a → T1b → T1c → T1d. T1c et le chiffrement peuvent avancer en parallèle de T1b.

---

## 3. T1a — Journal `seq` et pull incrémental

### 3.1 Décisions

**D1 — Journal « une ligne par entité », compteur par école.**
Table `SyncChange` : `(schoolId, entity, entityId) → seq, op (UPSERT|DELETE), changedAt`, clé unique sur `(schoolId, entity, entityId)`, index `(schoolId, seq)`.
Chaque écriture met à jour la ligne de l'entité avec un nouveau `seq`. Conséquences voulues :
- le journal **ne grossit pas** au-delà du nombre d'entités (pas de compaction ni de purge à écrire) ;
- un client au curseur `0` reçoit un état complet : **la première synchro et l'incrémentale sont le même code** ;
- le pull est **fondé sur l'état** (on renvoie la version courante de la ligne, jamais une suite d'événements à rejouer).

**D2 — `seq` attribué sous verrou, jamais par séquence globale.**
Une séquence Postgres globale peut valider le `seq` 6 avant le 5 : un client qui a lu jusqu'à 6 ne verrait jamais 5. On utilise donc un compteur par école (`SyncCursor(schoolId, lastSeq)`) incrémenté par `UPDATE … RETURNING` **dans la transaction de l'écriture** : le verrou de ligne est tenu jusqu'au commit, donc les `seq` deviennent visibles dans l'ordre. Coût : les écritures d'une même école sont sérialisées sur ce compteur, acceptable à l'échelle d'une école (et PGlite est de toute façon mono-connexion).

**D3 — Alimentation par déclencheurs SQL (`post-migrate/70_sync_journal.sql`), pas par le code applicatif.**
Un oubli dans un service ne doit pas créer un trou de synchro. Les déclencheurs `AFTER INSERT/UPDATE` sur les tables synchronisées appellent une fonction unique `sync_touch(entity, schoolId, id, op)`. Un `UPDATE` qui pose `deletedAt` produit `op = DELETE` (suppression logique = tombstone). Les déclencheurs et `btree_gist` fonctionnent déjà sur PGlite (validé en Phase 3) : à re-vérifier explicitement pour ce nouveau script.

**D4 — Périmètre du journal : uniquement les entités que les clients lisent.**
v1 : `TimetableSlot`, `TimePeriod`, `Enrollment` (+ identité élève projetée), `Classroom`, `Subject`, `Term`, `Evaluation`, `Grade`, `Attendance`. Pas de journal pour la finance, la discipline, etc. (hub uniquement). Ajouter une entité = une ligne de registre + un déclencheur.

**D5 — Visibilité calculée au pull, par projection.**
Chaque entité a une fonction `project(entityId, actor) → données | null`. `null` (hors périmètre ou supprimé) ⇒ le pull émet `REMOVE`. Cela gère « le créneau a été réattribué à un autre enseignant » sans journal par utilisateur. Isolation école : `schoolId` toujours dérivé de la session, jamais du client.

**D6 — Contrat du pull.**
`GET /api/sync/pull?since=<seq>&limit=<n>` → `{ changes: [{entity, id, op, data?}], nextSeq, hasMore }`.
- `limit` par défaut 500, max 2000 ; le client boucle tant que `hasMore`.
- `nextSeq` est persisté côté client **dans la même transaction SQLite** que l'application des changements (pas de curseur avancé sans données appliquées).
- Curseur inconnu ou supérieur au `lastSeq` serveur (hub recréé) ⇒ réponse `RESET` : le client vide ses tables synchronisées **hors outbox** et repart de `0`.

**D7 — Remplacement net.** `GET /api/sync/roster` et `POST /api/sync/attendance` sont **supprimés dans le même lot** que l'arrivée de `pull` / `push` ; `apps/teacher` et `packages/local-db` sont adaptés d'un seul bloc. Aucun alias, aucune double implémentation.

### 3.2 Poussée généralisée
`POST /api/sync/push` : `{ operations: [{ operationId, type, payload }] }`, **registre de gestionnaires** `type → handler` (`ATTENDANCE` = `applyAttendanceOperation` existant ; `EVALUATION` et `GRADE` en T1b). Même table `SyncReceipt`, même idempotence, mêmes résultats `APPLIED | CONFLICT_SERVER_WINS | REJECTED`. L'ancienne route `/api/sync/attendance` est supprimée (D7).

### 3.3 Schéma
2 tables nouvelles (`SyncChange`, `SyncCursor`) dans `prisma/schemas/sync.prisma` + script `post-migrate/70_sync_journal.sql` (déclencheurs). Aucun changement des modèles existants. Rejouer `hub:db:prepare` sur PGlite vierge **et** sur une base préexistante (idempotence).

### 3.4 Côté client (`packages/local-db`)
Schéma local **réécrit directement** (aucune base locale publiée à préserver : les bases de développement sont supprimées et recréées) : table `sync_state(key, value)` (curseur) et tables locales alimentées par le pull ; les tables `roster_*` sont remplacées, pas conservées. Le mécanisme `upgradeLocalSchema` (`PRAGMA user_version`) est gardé, car c'est la structure du code, pas une contrainte de compatibilité. Cycle : **push d'abord, pull ensuite** (comportement actuel conservé), déclenché à la saisie, toutes les 15 s, et à la reconnexion.

### 3.5 Tests / critères de fin
- Unitaires : ordre des `seq` sous écritures concurrentes (pas de `seq` visible avant un plus petit), reprise après `hasMore`, `RESET`, projection `REMOVE`.
- Bout en bout sur hub PGlite : 2 clients, écritures croisées, coupure en plein pull, reprise sans doublon ni perte.
- `turbo ts:check` 8/8, `bun run test`, `hub:db:prepare` double passe.

---

## 4. T1b — Notes hors ligne

### 4.1 Décisions
**D8 — L'enseignant peut créer une évaluation hors ligne, puis y saisir des notes (décision validée par le propriétaire).** Comme une évaluation engage la classe et la moyenne, la création est encadrée par des règles strictes (D11b) et reste **modifiable par l'enseignant uniquement dans un périmètre étroit** : créer ; modifier le titre et la date ; modifier barème/coefficient **seulement tant qu'aucune note n'existe**. La suppression reste réservée au hub / à l'administration.

**D8b — Identifiant d'évaluation généré côté client (UUID v7).** Nécessaire pour que les notes saisies hors ligne puissent référencer une évaluation que le serveur n'a pas encore vue. Le serveur accepte l'`id` fourni après validation du format ; un `id` déjà existant avec un contenu identique est un rejeu (no-op), avec un contenu différent il est **rejeté**. Le `schoolId` vient toujours de la session.

**D8c — Dépendances dans l'outbox.** Une note saisie sur une évaluation créée hors ligne dépend de l'opération `EVALUATION` correspondante : les opérations sont envoyées **dans l'ordre de création** et traitées dans l'ordre au sein d'un lot. Si l'évaluation est rejetée, les notes qui en dépendent sont rejetées avec le motif « évaluation rejetée : <motif> » (jamais supprimées en silence), et restent visibles localement pour être recopiées ou abandonnées.

**D9 — Notes = concurrence optimiste, jamais « dernier écrivain gagne ».** Une note est un enjeu plus élevé qu'un pointage : une correction faite par l'administration ne doit pas être écrasée silencieusement par une saisie hors ligne ancienne. Même mécanisme que l'appel (`baseUpdatedAt`), conflit ⇒ `CONFLICT_SERVER_WINS` + `currentUpdatedAt`, et l'enseignant **voit** le conflit et choisit (reprendre la valeur serveur ou ressaisir).

**D10 — Clé naturelle, pas d'id client.** `Grade` est unique sur `(evaluationId, enrollmentId)` : l'opération `GRADE` cible cette paire, ce qui rend la création idempotente par construction (en plus de `SyncReceipt`).

**D11 — Règles de rejet** (fonction pure `getGradeRejectionReason`, testée) :
1. évaluation ou inscription introuvable dans l'école ;
2. `Evaluation.isLocked` ;
3. l'enseignant n'est pas affecté à cette `(classe, matière)` (propriété) ;
4. inscription non active / élève hors classe de l'évaluation ;
5. `status = GRADED` ⇒ `0 ≤ score ≤ maxScore` ; `status ≠ GRADED` ⇒ `score = null` (miroir du CHECK en base) ;
6. `remark` : longueur bornée.
Le rejet est **définitif** (pas de nouvelle tentative) ; une panne technique ne produit pas de résultat et l'opération est renvoyée (comportement actuel).

**D11b — Règles de rejet de la création / modification d'une évaluation** (fonction pure `getEvaluationRejectionReason`, testée) :
1. classe, matière ou trimestre introuvables dans l'école ;
2. l'enseignant n'est pas affecté à cette `(classe, matière)` (même règle de propriété que D11-3) ;
3. le trimestre n'appartient pas à l'année académique courante, ou est clos ;
4. `type` hors énumération `EvaluationType` ;
5. `0 < maxScore ≤ 100` et `0 < coefficient ≤ 10` (bornes de départ, configurables par école plus tard) ;
6. `heldAt` dans l'intervalle de l'année académique ;
7. plafond d'évaluations par `(classe, matière, trimestre)` (valeur de départ : 20) — garde-fou contre une boucle ou un client défaillant ;
8. modification du barème ou du coefficient alors qu'au moins une note existe, ou évaluation `isLocked` ;
9. `id` déjà utilisé avec un contenu différent (D8b).

**D12 — Verrouillage pendant l'absence.** Si l'évaluation est verrouillée côté hub alors que l'enseignant est hors ligne, ses notes en attente sont rejetées avec le motif « évaluation verrouillée » et restent visibles localement en erreur, jamais supprimées en silence.

### 4.2 Contenu
- `modules/evaluation/applyEvaluationOperation.ts` (+ `services/evaluation/policy.ts` pour D11b) et `modules/evaluation/applyGradeOperation.ts` (+ `services/grade/policy.ts` pour D11) ; handlers `EVALUATION` et `GRADE` dans le registre de push.
- Local : tables `evaluation`, `grade` ; outbox : `EVALUATION` clé `entity_key = evaluationId` (une seule opération en attente par évaluation, la dernière remplace la précédente tant qu'elle n'est pas envoyée) et `GRADE` clé `evaluationId:enrollmentId` (même principe). Colonne `depends_on` (nullable) pour D8c.
- Écran « Notes » dans `apps/teacher` : création d'une évaluation (type, titre, barème, coefficient, date, trimestre), grille élèves × évaluation, indicateurs *en attente / synchronisé / conflit / verrouillé / rejeté*. Les évaluations créées hors ligne sont marquées « à synchroniser ».
- Contrôle des bornes **aussi côté client** (même fonction pure partagée) pour un retour immédiat ; le serveur reste l'autorité.
- Audit des modifications de notes (`logAuditAsync`, avant/après) comme pour l'appel.

### 4.3 Tests / critères de fin
Règles D11 et D11b (une par cas), création hors ligne puis notes sur cette évaluation dans le même lot, évaluation rejetée → notes dépendantes rejetées avec motif, rejeu de la création (même `id`, même contenu = no-op ; contenu différent = rejet), modification du barème après la première note (rejet), conflit obsolète, évaluation verrouillée entre-temps, rejeu de la même opération (no-op), saisie hors ligne → fermeture app → réouverture → synchro, scénario hub coupé comme à l'étape 10.

---

## 5. T1c — Reconnexion par `hub_id` & chiffrement local

### 5.1 Reconnexion
**D13 — Ne jamais envoyer le jeton à une adresse non authentifiée.** La balise UDP n'est pas authentifiée : n'importe quel appareil du réseau pourrait annoncer le `hub_id` d'un autre et recevoir le jeton Bearer. On ajoute donc une **identité cryptographique du hub** :
- le hub génère une paire **Ed25519** (`hub-key`) à côté de `hub-id`/`hub-secret` ; côté hub, signature avec `node:crypto` (aucune dépendance) ;
- **appairage** : l'écran du hub affiche l'**empreinte** (SHA-256 de la clé publique) sous forme de QR et de code court, sur le modèle de l'appairage QR de `attendancy` (`packages/chat/src/pairing.ts`). Le client mémorise la clé publique et vérifie qu'elle correspond à l'empreinte scannée/saisie ; sans QR (simple découverte), la première connexion affiche l'empreinte à confirmer par l'utilisateur ;
- **vérification côté client** avec `@noble/ed25519`, comme `attendancy` (`packages/auth/src/device/signing-key.ts`) : WebCrypto n'offre pas Ed25519 sur les anciens WebView Android, or `apps/teacher` vise aussi l'APK ;
- à la reconnexion, le client envoie un **nonce** à l'adresse découverte (`GET /api/hub/identity?nonce=…`), le hub répond signé ; **le jeton n'est envoyé qu'après vérification** de la signature.
Si la signature échoue : adresse ignorée, avertissement à l'utilisateur.

**D14 — Procédure.** Une adresse découverte ou scannée est refusée si elle n'est pas locale (10/8, 172.16/12, 192.168/16, 169.254/16, loopback, `.local`) — même garde que `isLocalHost` d'`attendancy`, pour qu'un QR ou une balise malveillante ne renvoie pas l'appareil vers un serveur public. Échec de connexion à l'URL mémorisée → écoute des balises pendant ≤ 8 s → si un hub annonce le même `hub_id`, vérification D13 → mise à jour silencieuse de l'URL en session → reprise du cycle. Aucune déconnexion manuelle requise (retire la limite documentée dans la passation).

### 5.2 Chiffrement de la base locale
**D15 — SQLCipher, sans repli dégradé.** Fonctionnalité `bundled-sqlcipher-vendored-openssl` de `rusqlite` dans `crates/local-sqlite`. Clé aléatoire de 256 bits générée au premier lancement, **rangée dans le coffre OS** (même mécanisme que le jeton), jamais dérivée du mot de passe (qui peut changer, et le mot de passe provisoire est faible). La base entière est chiffrée : on ne bascule pas sur un chiffrement partiel de colonnes.
- **Pas de migration clair → chiffré** : la base locale est créée chiffrée dès le départ ; toute base de développement non chiffrée est supprimée. (Garde-fou conservé : ouverture avec une mauvaise clé = refus explicite, base non écrasée.)
- **Prérequis de build, à valider dès le premier jour (ce n'est pas une décision à prendre mais un fait à vérifier)** : OpenSSL « vendored » se compile sous Windows avec Perl et NASM installés ; ces outils sont à documenter dans le README de build et à ajouter à l'intégration continue. Si un obstacle apparaît, on le **résout dans l'outillage** (ex. OpenSSL précompilé via vcpkg), on ne dégrade pas le chiffrement. À vérifier aussi : disponibilité du coffre de clés sur **Android** (la crate `keyring` utilisée aujourd'hui pour le jeton ne couvre pas forcément Android) — sinon un plugin Keystore Tauri pour la clé SQLCipher ET le jeton.
- Le **hub PGlite** n'est pas concerné ici (chiffrement du disque = sujet d'exploitation, hors T1).

### 5.3 Tests / critères de fin
Reconnexion après changement d'IP (simulé avec 2 interfaces), faux hub usurpant le `hub_id` (jeton non envoyé), création directe chiffrée, ouverture avec mauvaise clé refusée, build Windows.

---

## 6. T1d — Réconciliation hub ↔ cloud & vue fondateur

> Le plus lourd : il dépend de T1a–T1c, d'où son rang en dernier. Ce n'est pas une question de production ou de clients (il n'y en a pas, cf. contexte) : **à démarrer après T1a–T1c validés**.

**D16 — Le hub est l'écrivain, le cloud est un réplica en lecture** pour tout ce qui est opérationnel. Le cloud n'accepte **aucune écriture métier concurrente** d'une école qui a un hub actif ; il agrège.

**D17 — Le hub réplique vers le cloud avec le même protocole** : le hub joue le rôle de *client* du cloud (push de ses changements par `seq` local, curseur de réplication persisté par `(hub_id, cloud)`). Pas de second protocole.

**D18 — Reprise sur panne.** Curseur de réplication avancé uniquement après accusé du cloud ; lots idempotents (`SyncReceipt` côté cloud, `deviceId = hub_id`) ; reprise automatique avec backoff (1 s → 5 min). Un hub recréé (base de développement réinitialisée) signale `RESET` et se **re-réplique intégralement** (le journal « une ligne par entité » rend cela peu coûteux).

**D19 — Conflits par domaine** (règle à graver dans `docs/techs/sync-conflicts.md`) :

| Domaine | Règle |
|---|---|
| Finance (paiements, dépenses, sessions de caisse) | **Ajout seul** ; correction par écriture inverse ; jamais d'écrasement |
| Notes | Concurrence optimiste (D9), rejet motivé |
| Appel | Concurrence optimiste existante |
| Fiches (élèves, personnes) | Dernier écrivain **par champ**, horloge = ordre du serveur (`seq`), jamais l'horloge du client |
| Référentiel (classes, matières, périodes) | Le hub gagne |

**D20 — Vue fondateur** : lecture seule sur le cloud, agrégats par école/site (effectifs, encaissements, impayés), jamais d'écriture inter-sites. Détail à spécifier après validation de D16–D19.

---

## 7. Questions ouvertes (à trancher avant d'implémenter)
- **Q1b** — D11b-5 et D11b-7 : bornes de départ (barème ≤ 100, coefficient ≤ 10, 20 évaluations par classe/matière/trimestre) acceptables ? **oui**
- **Q3** — D4 : `apps/desktop` (l'application de l'administration, qui tourne sur la machine du hub ou sur le réseau local) continue-t-elle à lire **en direct sur le hub (RPC)**, comme aujourd'hui ? Ma recommandation : **oui** ; 

## 8. Ordre d'exécution et estimation relative
T1a (M) → T1b (M+, réutilise T1a ; la création d'évaluation ajoute un handler, des règles et la gestion des dépendances d'outbox) ‖ T1c (M, indépendant, vérification du build SQLCipher/Windows/Android en premier) → T1d (L, différé).
Chaque sous-lot : branche dédiée, `turbo ts:check` 8/8, `generate:types-check`, tests listés, mise à jour de `docs/passasion.md`.
