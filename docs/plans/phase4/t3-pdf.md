# T3 — Moteur d'impression PDF hors ligne (plan d'architecture)

> Statut : **Livré et vérifié (Lots 1 à 4, 22 déc. 2026).**
> **Contexte : développement pur** (comme `sync-v2.md`, `t2.md` et `t1d-replication.md`) : pas de données de production, pas de rétrocompatibilité ni de migration de données ; on remplace proprement.
> Base : état de `main` au 21 déc. 2026 (T2a/T2b livrés : `lib/storage/storedFiles.ts`, `storageKeys.ts` ; Lot 5 livré : `ReportCard` + `publishReportCard.ts` ; Lot 6 livré : `Payment` + `PaymentAllocation` ; Desktop Tauri : `openDocumentFile`).
> Périmètre v1 : **bulletin scolaire (`ReportCard`)** et **reçu de paiement (`Payment`)**. Les certificats, attestations et lettres de radiation viendront ensuite (avec T4 `.docx` pour les modèles personnalisables).

---

## 1. Point de départ (déjà livré — à ne pas refaire)

| Brique | Emplacement | Constat vérifié |
|---|---|---|
| Modèle `ReportCard` + `pdfPath` | `apps/web/prisma/schemas/evaluation.prisma` | `pdfPath String?` déjà présent (« chemin storage relatif, jamais une URL »), `data Json`, `version Int`, `status` (`DRAFT`/`PUBLISHED`/`REVOKED`), `revokedAt`, `revokeReason`. |
| Immutabilité du snapshot | `apps/web/prisma/post-migrate/50_evaluation.sql` | `trigger_forbid_report_card_snapshot_update` bloque toute modification de `data`, `enrollmentId`, `termId` et `version` hors `DRAFT`, **mais autorise déjà la mise à jour de `pdfPath` après publication**. |
| Publication du bulletin | `apps/web/src/modules/evaluation/publishReportCard.ts` | Construit le snapshot JSON `schemaVersion: 1` (`student`, `classroom`, `scale`, `subjects`, `generalAverage`, `honor`, `councilDecision`). **Manques pour impression autonome** : en-tête établissement, année scolaire, période, rang/stats de classe et bilan d'absences (§3.1). |
| Clé de stockage `report-cards` | `apps/web/src/lib/storage/storageKeys.ts` | Famille déjà réservée et validée par `parseStoredFileKey` : `schools/<schoolId>/report-cards/<reportCardId>-v<version>.pdf`. |
| Écriture atomique disque | `apps/web/src/lib/storage/storedFiles.ts` | `writeStoredFile` / `readStoredFile` / `removeStoredFile` sous `STORAGE_DIR` (partagé avec photos et pièces jointes). |
| Paiements & reçus | `apps/web/prisma/schemas/finance.prisma` | `Payment` (`receiptNumber` `REC-AAAA-00001`, `amount`, `method`, `reference`, `paidAt`, `canceledAt`, `cancelReason`) + `PaymentAllocation[]`. **Pas de colonne `pdfPath`** (immuable en base). |
| Ouverture de fichier Desktop | `apps/desktop/src/lib/native.ts` | `openDocumentFile(fileName, bytes)` existe déjà côté Tauri : écrit en fichier temporaire et ouvre dans l'application système par défaut (lecteur PDF Windows avec `Ctrl+P`). |
| Empaquetage sidecar | `apps/web/next.config.ts` | `output: "standalone"` (~95 Mo) avec `outputFileTracingIncludes` déjà utilisé pour inclure les assets lus sur disque au runtime (`.wasm`, `.sql`). |

---

## 2. Comparatif des moteurs PDF hors ligne

Contraintes non négociables : **zéro accès Internet à l'exécution**, **accents français complets** (`é`, `è`, `ê`, `à`, `ç`, `œ`, `’`, `« »`), **compatible Windows** (sidecar Node standalone embarqué dans l'installateur NSIS, qui pèse déjà ~95 Mo + ~80 Mo de Node), **génération reproductible** côté serveur (pour archiver `ReportCard.pdfPath`), **rapide sur PGlite** (45 bulletins d'une classe en quelques secondes).

| Critère | **A. `pdf-lib` + `@pdf-lib/fontkit` (recommandé)** | **B. `pdfkit`** | **C. Typst CLI (binaire embarqué)** | **D. Chromium / Playwright ou WebView2** |
|---|---|---|---|---|
| **Hors ligne (0 Internet)** | Oui, 100 % | Oui, 100 % | Oui, 100 % | Oui (Chromium embarqué) / oui (WebView2) |
| **Polices embarquées** | `.ttf` / `.otf` embarquées dans `apps/web/assets/fonts/` (subsetting automatique) | `.ttf` embarquées + attention aux `.afm` chargés depuis `node_modules` | Polices embarquées ou système | Polices CSS locales |
| **Poids ajouté à l'installateur** | **~1,5 Mo** (lib JS + 2-3 fontes TTF OFL) | **~2 Mo** (lib JS + fontes) | **+30 à 40 Mo** (binaire par OS) | **+150 à 250 Mo** (Playwright) / 0 Mo (WebView2) |
| **Compatibilité Windows & standalone** | Pur JS/ESM (`Uint8Array`), 0 binaire natif, 0 sous-processus, `copyPages` natif pour les lots | Node pur, nécessite `serverExternalPackages` (fichiers `.afm` sinon cassés en bundle) | Second binaire à télécharger/signer par plateforme (`prepare-hub.mjs`), 1 spawn/PDF | Playwright rédhibitoire ; WebView2 (`window.print()`) **ne produit pas de `Uint8Array` archivable côté serveur** |
| **Mise en page tableaux / multi-pages** | Coordonnées explicites + petit moteur interne pur de lignes/tableaux/wrapping (très déterministe, testable sans rendu) | Flux texte + wrapping intégré, mais fusion de PDF externes absente (exige `pdf-lib` en plus pour les lots) | Excellent langage de mise en page, mais dépendance externe lourde | HTML/CSS familier, mais rendu non déterministe d'un poste Windows à l'autre |
| **Perf (lot 45 bulletins)** | ~0,3–1 s en mémoire | ~0,5–1,5 s | ~2–5 s (spawns) | ~10–25 s + RAM élevée |

**Recommandation : Candidat A (`pdf-lib` + `@pdf-lib/fontkit` + générateur de matrice QR pur JS, ex. `qrcode`)** avec polices **Liberation Sans** ou **Inter** (`Regular` + `Bold` + `Italic`, licence OFL, ~500–800 Ko au total) rangées dans `apps/web/assets/fonts/` et ajoutées à `outputFileTracingIncludes` dans `apps/web/next.config.ts`.
- Zéro binaire natif, zéro sous-processus, impact < 2 Mo sur l'installateur NSIS, fusion multi-pages native (`PDFDocument.copyPages`) pour les lots de classe, et fonctions de mise en page testables unitairement.

---

## 3. Périmètre v1 : contenu, intégrité et stockage

### 3.1 Bulletin scolaire (`ReportCard`)

**D1 — Enrichissement du snapshot figé `ReportCard.data` (`schemaVersion: 2`).**
Le bulletin PDF est généré **exclusivement** depuis `ReportCard.data` (plus éventuellement le fichier logo si présent sur disque), jamais en relisant les tables courantes (`Grade`, `Enrollment`, `School`, `Classroom`). Pour garantir qu'une réimpression des années plus tard produise exactement le même document, `publishReportCard.ts` fige à la publication :
- `schemaVersion: 2`, `generatedAt` ;
- `school`: `{ name, address, phone, country, logoPath }` (figé à l'instant T ; si le logo disque a disparu plus tard, le rendu s'en passe proprement sans échouer) ;
- `academicYear`: `{ id, name }` ;
- `term`: `{ id, name, startDate, endDate } | null` (`null` = bulletin annuel) ;
- `student`: `{ id, matricule, firstName, lastName, sex, dateOfBirth, birthPlace }` ;
- `classroom`: `{ id, name, gradeLevel, series, mainTeacherName }` ;
- `scale`: `{ maxScore, passMark }` ;
- `subjects`: `[{ subjectId, subjectName, subjectCode, coefficient, average, weightedScore, appreciation }]` ;
- `generalAverage`, `totalCoefficients`, `honor`, `councilDecision` (`distinction`, `appreciation`) ;
- `classStats`: `{ studentCount, classAverage, minAverage, maxAverage, rank }` (calculé à la publication sur les élèves actifs de la classe pour cette période) ;
- `attendanceSummary`: `{ absentCount, lateCount, justifiedCount }` (sur la période du bulletin).

*(Développement pur : pas de rétrocompatibilité avec `schemaVersion: 1` ; les bases de développement se recréent.)*

**D2 — Stockage sur disque (`ReportCard.pdfPath`) et réimpression déterministe.**
- Clé disque (déjà définie dans `storageKeys.ts`) : `schools/<schoolId>/report-cards/<reportCardId>-v<version>.pdf`.
- **Écriture paresseuse idempotente** à la première demande `GET /api/report-cards/[reportCardId]/pdf` (ou pré-génération optionnelle) :
  1. Si `ReportCard.pdfPath` est renseigné et que `readStoredFile(pdfPath)` renvoie les octets → on sert directement le fichier figé.
  2. Sinon (première génération, ou fichier local manquant après réinstallation du hub) → on génère le PDF depuis `ReportCard.data`, on l'écrit atomiquement via `writeStoredFile(key, bytes)`, et on renseigne `ReportCard.pdfPath` en base (autorisé par `50_evaluation.sql` sans toucher `data`).
- **Réplication cloud (Q3)** : `ReportCard.pdfPath` n'a pas besoin d'être copié sur S3 tant que `ReportCard.data` est la source de vérité figée : en cas de perte du disque, le PDF se régénère à l'identique depuis `ReportCard.data`.
- **Bulletin `REVOKED` (Q4)** : si le statut est `REVOKED`, on ne sert pas le fichier `PUBLISHED` brut ; on génère (ou surcharge) un PDF portant un **filigrane diagonal « RÉVOQUÉ »** ainsi que la date et le motif de révocation en pied de page (audit et litiges).

**D3 — Impression en lot d'une classe entière.**
- `GET /api/report-cards/batch/pdf?classroomId=<uuid>&termId=<uuid|ANNUAL>` :
  - Récupère tous les bulletins `PUBLISHED` de la classe × période, triés par nom d'élève (`lastName`, `firstName`).
  - Réutilise (ou génère et met en cache via D2) le PDF de chaque élève, puis assemble leurs pages dans **un seul PDF A4 multi-pages** via `PDFDocument.copyPages` (borne maximale : 150 élèves par lot).
  - Répond 404 avec message clair si aucun bulletin publié n'existe pour cette classe et cette période.

### 3.2 Reçu de paiement (`Payment`)

**D4 — Génération à la volée, sans `pdfPath` sur disque.**
- `Payment` et `PaymentAllocation` sont déjà en ajout seul / immuables (D2 finance, `55_finance.sql`).
- Générer le reçu **à la volée** évite d'ajouter une colonne/purge/réplication de fichiers supplémentaires, et garantit un point essentiel : si un encaissement est annulé ultérieurement (`canceledAt != null`), toute réimpression affiche immédiatement un **filigrane diagonal « ANNULÉ »** avec la date et le motif (`cancelReason`), sans risque de resservir un ancien PDF « valide » depuis le disque.
- **Contenu du reçu** :
  - en-tête établissement (`name`, adresse, téléphone, logo optionnel) ;
  - numéro `REC-AAAA-00001` en évidence (`font-mono`), date/heure d'encaissement, caissier (`recordedBy`) ;
  - élève(s) concerné(s) (nom complet, matricule, classe) ;
  - tableau des imputations (`PaymentAllocation` : libellé du `FeeStructure`, montant imputé) ;
  - montant total encaissé (chiffres + optionnellement en lettres françaises), mode de règlement (`CASH`, `MOBILE_MONEY`, `BANK_TRANSFER`, `CHECK`, `CARD`) et référence opérateur éventuelle ;
  - solde restant des frais imputés ;
  - **QR code de contrôle hors ligne** encodant une chaîne compacte signée ou vérifiable localement (`EPE-REC|<receiptNumber>|<amount>|<paidAt>|<schoolSlug>`).

---

## 4. Formats papier

| Document | Formats supportés | Dimensions PDF (`pt`) | Usage terrain |
|---|---|---|---|
| **Bulletin** | `a4` (portrait, unique) | `595.28 × 841.89` (210 × 297 mm) | Standard scolaire ; 1 page optimisée (jusqu'à ~14 matières), passage propre sur page 2 au-delà (en-tête élève répété). |
| **Reçu** | `a5` (paysage ou portrait) | `419.53 × 595.28` (148 × 210 mm) | Reçu individuel standard sur imprimante bureautique. |
| **Reçu** | `a4` (**duplicata** : 2 × A5 sur 1 page A4 avec ligne de découpe) | `595.28 × 841.89` (210 × 297 mm) | **Souche École + Exemplaire Famille** sur une seule feuille A4 (usage très fréquent en caisse au Togo). |
| **Reçu** | `ticket` (**thermique 80 mm**) | `226.77` de large × hauteur dynamique (marges 4 mm) | Imprimantes thermiques POS de caisse (coupe automatique). |

---

## 5. Transport HTTP, droits, sécurité et accès depuis `apps/desktop`

### 5.1 Routes HTTP hors RPC (transport seulement, modèle T2a)
Les octets PDF ne passent pas par le RPC JSON :
- `GET /api/report-cards/[reportCardId]/pdf` : session + droit `EVALUATION`/`READ` (ou `GRADE`/`READ`), contrôle strict `schoolId` (404 si autre école ou introuvable).
- `GET /api/report-cards/batch/pdf?classroomId=<uuid>&termId=<uuid|ANNUAL>` : mêmes contrôles.
- `GET /api/payments/[paymentId]/receipt?format=a5|a4|ticket` : session + droit `PAYMENT`/`READ`, contrôle strict `schoolId` (404 sinon).
- **En-têtes systématiques** :
  - `Content-Type: application/pdf`
  - `Content-Disposition: inline; filename="…"; filename*=UTF-8''…` (`buildDocumentContentDisposition` adapté ou mode `inline`/`attachment`)
  - `Cache-Control: private, no-store`
  - `X-Content-Type-Options: nosniff`
  - `Content-Security-Policy: sandbox`

### 5.2 Accès depuis `apps/desktop`
- Nouveau transport `apps/desktop/src/lib/pdfFiles.ts` utilisant `hubFetch` (en-tête `Authorization` + `x-local-school-id`) et **`openDocumentFile(fileName, bytes)`** (`apps/desktop/src/lib/native.ts`, déjà en place dans Tauri) :
  - sous Tauri (Windows) : ouvre immédiatement le PDF dans le lecteur système par défaut (aperçu + impression `Ctrl+P`), sans installer de nouveau plugin Tauri en v1 ;
  - hors Tauri (navigateur dev) : ouvre le `Blob` dans un nouvel onglet (`window.open`).
  - Action secondaire « Enregistrer » (téléchargement `Blob`, identique à `downloadDocument` dans `apps/desktop/src/lib/documents.ts`).
- **Points d'entrée UI (à plat, mode Operate)** :
  - `ReportCardsTab.tsx` : bouton « PDF » sur chaque ligne de bulletin (`PUBLISHED` ou `REVOKED`) + bouton « Imprimer toute la classe (PDF) » dans la barre d'actions dès qu'une classe et une période sont sélectionnées.
  - `PaymentsPanel.tsx` : bouton « Imprimer le reçu » directement sur le bandeau de confirmation après encaissement + sur chaque ligne du tableau, avec choix du format mémorisé localement (`a4` duplicata / `a5` / `ticket`).
- Pas de PDF côté `apps/teacher` (hors périmètre enseignant).

---

## 6. Découpage en lots et critères de fin

| Lot | Contenu | Dépend de |
|---|---|---|
| **1 — Socle PDF & polices** | Installation `pdf-lib` + `@pdf-lib/fontkit` + `qrcode`, polices TTF OFL dans `apps/web/assets/fonts/`, `outputFileTracingIncludes` dans `next.config.ts`, primitives pures de mise en page (`lib/pdf/{fonts,layout,qr,formats}.ts`), tests unitaires (en-tête `%PDF-`, dimensions A4/A5/ticket 80 mm, accents français, retour à la ligne multi-lignes). | — |
| **2 — Bulletins PDF** | Enrichissement du snapshot `publishReportCard.ts` (`schemaVersion: 2`), `renderReportCardPdf` (pur), orchestration + cache disque `ReportCard.pdfPath` (`modules/evaluation/reportCardPdf.ts`), assemblage de classe (`batch`), routes `/api/report-cards/[id]/pdf` et `/batch/pdf`, filigrane `REVOKED`, tests PGlite (déterminisme, réimpression après suppression du fichier disque, isolation école 404, lot de 45 élèves). | 1 |
| **3 — Reçus PDF** | `renderPaymentReceiptPdf` (pur, 3 formats `a5`, `a4` duplicata, `ticket` 80 mm, QR de contrôle, filigrane `ANNULÉ`), module `modules/finance/paymentReceiptPdf.ts`, route `GET /api/payments/[id]/receipt`, tests unitaires + PGlite. | 1 |
| **4 — Intégration Desktop & build** | `apps/desktop/src/lib/pdfFiles.ts` + helpers purs testés, branchement dans `ReportCardsTab.tsx` et `PaymentsPanel.tsx`, vérification `turbo ts:check` 8/8, `vite build`, `apps/desktop` `bun test ./src/`, et test du bundle standalone (`next build`) avec polices embarquées hors ligne. | 2, 3 |

---

## 7. Décisions actées (21 déc. 2026)

- **Q1 — Moteur PDF (§2)** : **`pdf-lib` + `@pdf-lib/fontkit` + `qrcode` + polices TTF OFL embarquées** dans `apps/web/assets/fonts/` (traçage `outputFileTracingIncludes` dans `next.config.ts`).
- **Q2 — Format de reçu par défaut (§4)** : **`a4` duplicata** (Souche École + Exemplaire Famille sur 1 page A4), avec `a5` et `ticket` 80 mm sélectionnables.
- **Q3 — Copie S3 de `ReportCard.pdfPath` (§3.1)** : **pas de copie S3** — régénération déterministe depuis `ReportCard.data` si le fichier local manque.
- **Q4 — Bulletin `REVOKED` (§3.1)** : **PDF accessible avec filigrane diagonal « RÉVOQUÉ » + date et motif** (audit/litige).
- **Q5 — Signatures / cachet sur le bulletin** : **blocs de signature texte** (« Le Professeur Principal », « Le Directeur », « Le Parent / Tuteur ») en v1.
