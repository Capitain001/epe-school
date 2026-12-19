# Plan d'implémentation — Phase 4 : MVP commercialisable

Document opérationnel dérivé de [`docs/PRODUIT.md`](./PRODUIT.md), prenant la suite de [`docs/PLAN.md`](./PLAN.md) (Phase 3 terminée : schéma 81 modèles, 57 services, 8/8 packages verts).

> [!IMPORTANT]
> **Séparation stricte** : ce document distingue les **lots métier** exécutables directement sur le socle et le schéma existants (Partie A) des **chantiers techniques structurants** (Partie B), qui exigent un plan d'architecture dédié rédigé par le propriétaire avant toute implémentation.

---

## Partie A — Lots métier exécutables (sur l'architecture existante)

Ces lots n'introduisent aucune nouvelle brique d'infrastructure ni refonte de schéma : ils appliquent strictement `service-module-pattern` et les conventions UI `@epe/ui`.

| Lot | Contenu | Impact schéma | Dépend de |
|---|---|---|---|
| **4.1 – Caisse & Trésorerie** | `cash-session` (ouverture/clôture quotidienne + calcul théorique/écart + audit), rattachement automatique des paiements `CASH` à la session ouverte, `expense-category`, `expense` (workflow `PENDING → APPROVED/REJECTED → PAID`), synthèse trésorerie (encaissements − dépenses) + onglets `apps/desktop` | Aucun | Phase 3 |
| **4.2 – Rentrée rapide & Import/Export tabulaire** | **Réinscription en lot** d'une année à l'autre (`modules/admission/promoteClassroom.ts` via `Enrollment.finalDecision` : `PROMOTED` / `REPEAT` / `EXCLUDED`, clôture `COMPLETED` + nouvelles inscriptions + `StudentFee` automatiques) ; **import notes** (`ImportKind.GRADES` sur le pipeline `import-batch` existant, dry-run + contrôle `isLocked`/`maxScore`) ; **export CSV/tabulaire** côté client (listes de classe, encaissements, impayés, résultats) | Aucun | 4.1 |
| **4.3 – Écrans Discipline, Annonces & Vacataires** | Écrans `apps/desktop` sur les services P2 déjà livrés (`discipline-incident`, `discipline-sanction`, `announcement`, `announcement-delivery`) ; modèles de texte copiables pour relances manuelles ; suivi mensuel des heures assurées par les enseignants `VACATAIRE` (`TimetableSlot` / `LessonLog` / `SlotException`) | Aucun | Phase 3 |

### Détail du Lot 4.1 — Caisse quotidienne & Trésorerie
- `cash-session` : une seule session ouverte par `(schoolId, cashierId)` ; `openCashSessionAction(initialBalance)`, `closeCashSessionAction(cashSessionId, finalActualBalance, notes)` calculant `finalTheoreticalBalance = initialBalance + Σ paiements CASH non annulés` et `difference = finalActualBalance - finalTheoreticalBalance` + `logAuditAsync`.
- `modules/finance/recordPayment.ts` : si `method === 'CASH'` et `cashSessionId` non fourni, rattachement automatique à la session ouverte du caissier s'il en a une.
- `expense-category` : CRUD + soft delete.
- `expense` : CRUD + soft delete + transitions `PENDING → APPROVED | REJECTED → PAID` + audit.
- Synthèse trésorerie : `getTreasurySummaryAction(fromDate, toDate)` (calculée à la volée, jamais stockée).
- UI `apps/desktop` : sous-onglets **Caisse** et **Dépenses & Trésorerie** dans `FinanceTab`.

---

## Partie B — Piste parallèle : chantiers techniques structurants (sessions dédiées)

> [!WARNING]
> **Ne pas implémenter ces chantiers sans leur plan d'architecture validé.** Ils avancent sur une **piste parallèle** indépendante des lots métier (Partie A) : chaque chantier fait l'objet d'une session / d'un document de spécification dédié rédigé par le propriétaire, puis intégré dès validation.

| ID | Chantier | Plan dédié (à rédiger) | Statut | Décisions d'architecture requises | Débloque |
|---|---|---|---|---|---|
| **T1** | Synchro avancée, Notes hors ligne & Hub LAN ↔ Cloud | `docs/tasks/sync-v2.md` | En attente de plan | Journal monotone `seq`, pull `since=seq`, protocole de réconciliation hub LAN ↔ cloud (source de vérité, reprise sur panne, conflits par domaine, vue fondateur), SQLite local notes (`apps/teacher`), reconnexion par `hub_id`, chiffrement SQLCipher. | Notes hors ligne enseignant + vue fondateur multi-sites |
| **T2** | Stockage fichiers (`Document`) & pièces jointes | `docs/tasks/document-storage.md` | En attente de plan | Disque local hub vs object storage cloud (S3/R2), réplication hub ↔ cloud, contrôle d'accès téléchargement, limites de taille/quotas, purge des orphelins. | Pièces jointes (PV, justificatifs, rapports) + base pour T3/T4 |
| **T3** | Moteur d'impression PDF hors ligne | `docs/tasks/pdf-engine.md` | En attente de plan | Serveur Node/Next standalone vs rendu client Tauri/Chromium, polices embarquées sans Internet, impact sur la taille du bundle sidecar (~95 Mo), persistance `ReportCard.pdfPath`, formats A4/A5/ticket. | Reçus imprimables, bulletins PDF figés, certificats & radiations |
| **T4** | Moteur de modèles Word (`.docx`) | `docs/tasks/docx-templates.md` | En attente de plan | Bibliothèque templating, registre des variables autorisées (`{{nom_eleve}}`…), validation et sécurité ZIP/XML, gestion des modèles personnalisés par école. | Certificats, convocations et lettres de relance personnalisés |
| **T5** | Passerelles SMS / WhatsApp & Webhooks Mobile Money | `docs/tasks/external-gateways.md` | En attente de plan | File d'envoi asynchrone, retry/backoff, idempotence webhooks opérateurs, stockage sécurisé des clés API par école, mise en file hors ligne jusqu'au retour Internet. | Relances automatiques & rapprochement Mobile Money temps réel |
| **T6** | Appels & Messagerie interne | `docs/tasks/realtime-comms.md` | En attente de plan | Architecture temps réel (WebRTC / WebSocket / relais LAN), persistance, sécurité et chiffrement (`PRODUIT.md` §5). | Coordination équipe intégrée |

### Synchronisation entre la piste métier (A) et la piste technique (B)
- **Piste A (4.1 → 4.3)** avance sans bloquer sur T1–T6 et reste 100 % compatible avec le schéma actuel.
- **Piste B (T1–T6)** est cadrée et spécifiée en parallèle dans ses fichiers `docs/tasks/*.md` ; dès qu'un plan `T<n>` passe en statut **Validé**, son implémentation s'enchaîne comme un lot dédié.

---

## Critères de validation (Partie A)
1. Respect strict de `skills/service-module-pattern/SKILL.md` (`generate:types --all`, `generate:types-check`, `generate:naming`, `turbo ts:check` 8/8 verts).
2. Tests unitaires sur chaque règle métier pure (`apps/web/tests/` et `apps/desktop/src/lib/*.test.ts`).
3. `apps/desktop` : `bun run test` et `vite build` verts.
4. Mise à jour de `docs/passasion.md`.
