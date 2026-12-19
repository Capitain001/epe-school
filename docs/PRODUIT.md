# Vision produit — EPE school

Document de référence produit pour orienter les priorités fonctionnelles et commerciales d'EPE school (primaire → lycée, Afrique francophone).

---

## 1. Positionnement

Les établissements scolaires (privés, confessionnels et publics) n'achètent pas un logiciel « pour tout numériser » : ils cherchent une solution fiable, rapide à prendre en main et utilisable **sans dépendre d'Internet**, capable de sécuriser les encaissements, d'éliminer les erreurs de bulletins et de rassurer les parents sur le suivi quotidien.

### Avantage différenciant : architecture LAN / hors ligne d'abord
- La majorité des outils SaaS scolaires échouent sur le terrain à cause d'Internet instable, du coût des forfaits data pour les enseignants et des coupures de courant (postes sur batterie).
- Avec **un poste principal en hub LAN + des clients hors ligne** (desktop secrétariat + application enseignant), l'école continue d'encaisser, de faire l'appel et de saisir les notes **sans Internet et sans latence**, puis synchronise vers le cloud dès que le réseau revient.
- Pour les **fondateurs** (souvent propriétaires de plusieurs annexes ou en déplacement), la synchronisation cloud permet de consulter les encaissements et les effectifs du jour à distance.

---

## 2. Les 3 urgences métier (déclencheurs d'achat)

### 2.1 Maîtriser la caisse et les impayés (priorité n°1)
- **Réalité terrain** : paiements fractionnés (tranches, acomptes partiels), remises fratrie/bourses, avances reportées sur l'année suivante, mélange espèces + Mobile Money.
- **Réponse produit** :
  - Vue immédiate de *qui est à jour / qui doit combien* (par élève, par classe, par échéance).
  - Émission de **reçus numérotés infalsifiables**, y compris hors ligne (plages de numéros sans doublon).
  - Journal de caisse et clôture quotidienne fiables : aucune suppression silencieuse d'un paiement (annulation tracée et auditée uniquement).
  - Liste des relances prête à l'emploi par classe / échéance.

### 2.2 Produire des bulletins fiables sans ressaisie
- **Réalité terrain** : fins de trimestre/semestre chronophages sous Excel/papier, erreurs de coefficients/séries, litiges sur les notes ou réimpressions demandées des années plus tard (BEPC/BAC, transferts).
- **Réponse produit** :
  - Saisie des notes directement par les enseignants (y compris hors ligne) avec gestion des absences aux évaluations.
  - Verrouillage des évaluations et clôture du conseil de classe par la direction / le censeur.
  - Génération en un clic de **bulletins PDF propres, figés et versionnés** (snapshot immuable réimprimable à l'identique).

### 2.3 Prouver la rigueur aux parents (présences & discipline)
- **Réalité terrain** : pour une école privée, la réactivité sur les absences et les retards est un argument majeur de confiance et de fidélisation.
- **Réponse produit** :
  - Appel rapide en classe sur le poste/téléphone enseignant, même hors ligne.
  - Suivi des retards, workflow de justification d'absences, incidents et sanctions disciplinaires.

---

## 3. Besoins opérationnels terrain à forte valeur

- **Rentrée et passage de classe rapides** :
  - Import Excel/CSV des listes d'élèves (avec aperçu et correction d'erreurs).
  - Réinscription en lot d'une année à l'autre (admis en classe supérieure, redoublants).
  - Impression directe des documents courants : **certificats de scolarité, attestations de radiation, listes d'appel, cartes scolaires**.
- **Réalités pédagogiques locales** :
  - Séries (A, C, D, G…), groupes d'options/LV2 (plusieurs créneaux simultanés pour une même classe), coefficients propres à chaque classe.
  - Suivi des enseignants vacataires (lien entre séances assurées / cahier de texte et volume horaire).
- **Communication parent pragmatique** :
  - Privilégier les canaux réellement lus sur le terrain (**SMS / WhatsApp** : absence du jour, rappel d'échéance de scolarité, disponibilité du bulletin, convocation) avant de miser sur une application parent complexe.
- **Trésorerie simple pour le fondateur** :
  - Suivi des dépenses courantes (salaires, vacations, loyer, électricité, fournitures) face aux encaissements pour donner une lecture directe du solde réel.

---

## 4. Interopérabilité Excel & Word (adoption progressive)

Presque toutes les écoles travaillent déjà avec **Excel** (listes d'élèves, notes, suivi des paiements) et **Word** (attestations, convocations, PV, circulaires). Empêcher l'utilisateur de s'appuyer sur ces outils crée un rejet dès la rentrée. EPE school doit au contraire **s'intégrer à leurs habitudes** pour permettre une transition à leur rythme :

### Excel / CSV — pour toutes les données tabulaires (import + export)
- **Import guidé avec modèles pré-remplis** (toujours avec aperçu et erreurs ligne par ligne avant enregistrement) :
  - Listes d'élèves, inscriptions et tuteurs.
  - **Relevés de notes** : un enseignant peut télécharger la feuille Excel pré-remplie de sa classe (matricules + noms), saisir ses notes dans Excel hors ligne, puis la téléverser.
  - Enseignants, matières, grilles de frais.
- **Export Excel en un clic** : listes de classe, journal de caisse, état des impayés, moyennes et résultats (pour le comptable, le fondateur ou l'inspection).

### Word (`.docx`) & PDF — pour les documents administratifs et textes libres
- **Modèles Word personnalisables par l'école** : l'école conserve son en-tête, son cachet et sa mise en page dans Word pour les certificats de scolarité, attestations de radiation, convocations et lettres de relance ; EPE school remplit automatiquement les champs (`{{nom_eleve}}`, `{{classe}}`, `{{solde}}`, etc.).
- **Pièces jointes & import de texte** : un PV de conseil de classe, une circulaire, un rapport disciplinaire ou un justificatif rédigé sous Word/PDF peut être téléversé directement dans le dossier concerné au lieu d'obliger l'utilisateur à tout retaper dans l'application.
- **Garde-fou produit** : réserver **Excel** aux données structurées (élèves, notes, finance) et **Word** aux documents/modèles/pièces jointes (ne pas tenter de parser des tableaux libres non structurés dans Word, trop source d'erreurs).

---

## 5. Appels et messagerie interne (pilier)

Au-delà de l'administratif et de la pédagogie, la coordination quotidienne entre la direction, le secrétariat, les surveillants et les enseignants est un pilier d'EPE school. Les **appels** et la **messagerie interne** permettent à l'équipe de l'école de communiquer au même endroit que les dossiers élèves, les classes et le planning, sans dépendre de groupes informels dispersés sur des outils tiers.

*(Les spécifications techniques et le plan d'implémentation seront fournis séparément au moment venu.)*

---

## 6. Principes produit & pièges à éviter

1. **Simplicité d'exécution avant la richesse d'options** : le personnel de secrétariat tourne parfois vite et travaille sous forte pression à la rentrée. Interfaces sobres, rapides au clavier, sans surcharge visuelle, et impressions prêtes à l'emploi (reçus, listes, bulletins).
2. **Mobile Money pragmatique par étapes** : ne pas bloquer la sortie du module Finance sur des agréments API opérateurs. Livrer d'abord la saisie et le **rapprochement par référence de transaction SMS**, puis automatiser par webhook ensuite.
3. **Intégrité historique non négociable** : un paiement encaissé, un reçu émis ou un bulletin publié ne sont jamais réécrits silencieusement — toute correction passe par une annulation/révocation tracée.
4. **Coût data nul au quotidien** : toutes les actions récurrentes de l'école (caisse, appel, saisie de notes) doivent rester fluides sans accès Internet.

---

## 7. Cap MVP commercialisable (écoles pilotes)

Pour convaincre et équiper les premières écoles pilotes, le socle prioritaire couvre dans l'ordre :
1. **Mise en place & personnes** : année, classes, matières, enseignants, import/inscription élèves, tuteurs.
2. **Quotidien pédagogique** : grille horaire, emploi du temps, appel hors ligne enseignant + justifications.
3. **Évaluations & bulletins** : saisie de notes, moyennes/rangs, conseil de classe, bulletin PDF figé.
4. **Finance & caisse** : frais, échéanciers, encaissements + reçus numérotés, suivi des impayés, clôture de caisse et dépenses.
5. **Communication pragmatique & multi-sites** : relances/alertes (SMS/WhatsApp) et vue fondateur synchronisée vers le cloud.
