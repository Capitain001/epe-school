# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Direction et secrétariat d’école (`apps/desktop`)** : gèrent au quotidien l’établissement scolaire au Togo (année scolaire, structure académique, classes, élèves, inscriptions, enseignants, emploi du temps, présences, évaluations/bulletins, scolarité/finances, discipline, annonces, pièces jointes et accès).
- **Enseignants (`apps/teacher`)** : consultent leur emploi du temps et saisissent les appels et notes sur le réseau local ou hors-ligne, synchronisés avec le hub de l’école.

## Product Purpose

Fournir aux établissements scolaires au Togo une suite complète et fiable de gestion scolaire (académique, administrative, pédagogique et financière) capable de tourner sans dépendance permanente à Internet. Le succès se mesure par la fiabilité des opérations quotidiennes (inscriptions, appels, notes, paiements, justificatifs) et la rapidité d’exécution pour le personnel de l’école.

## Positioning

Architecture **local-first / hub embarqué** : le poste de direction (`apps/desktop`) peut héberger localement le hub Next.js + PostgreSQL/PGlite pour toute l’école, les postes enseignants (`apps/teacher`) se découvrent et se synchronisent sur le réseau local (LAN) ou fonctionnent hors-ligne, avec réplication incrémentale vers le cloud quand la connexion est disponible.

## Operating Context

- Établissements scolaires au Togo (système éducatif togolais : Primaire CP1–CM2, Collège 6e–3e, Lycée Seconde/Première/Terminale séries A4, C, D ; découpage en trimestres ou semestres ; référentiel officiel `docs/references/ecole-gouv-tg-cours.md`).
- Connexion Internet intermittente ou absente en journée : travail quotidien sur le poste bureau Windows (Tauri) et appareils enseignants connectés au réseau local de l’école.
- Utilisation intensive de formulaires structurés, tableaux de suivi, imports CSV en deux temps (vérification puis confirmation), et pièces jointes (PDF, images, Word) ouvertes dans les applications système dédiées.

## Capabilities and Constraints

- **Monorepo partagé** : `apps/desktop` (Tauri + Vite + React), `apps/teacher` (Tauri + Vite + React), `apps/web` (Next.js App Router — hub & portail web), `packages/ui` (primitifs UI partagés), `packages/client` (transport/session), `packages/types` (types et codes d’erreur partagés).
- **Langue** : interface et messages intégralement en **français**.
- **Sécurité et droits (RBAC strict)** : permissions granulaires par ressource et action (incluant `DOCUMENT` et `DOCUMENT_MEDICAL`), isolation stricte par école (`schoolId`), audit des opérations sensibles.
- **Contraintes hors-ligne / LAN** : toutes les actions critiques doivent rester compréhensibles et sûres en cas de coupure réseau (messages d’état hors-ligne, reprise propre, pas de perte silencieuse).
- **Posture UI confirmée** : interface sobre, rapide et directe, orientée efficacité opérationnelle.

## Brand Commitments

- Nom du produit : **EPE school**.
- Voix : directe, claire, en français naturel (éviter le jargon technique dans les écrans destinés au personnel scolaire).

## Evidence on Hand

- Plans et architecture du produit : `docs/PLAN.md`, `docs/plans/eleve.md`, `docs/plans/ELEVE-phase-0.md`, `docs/passasion.md`.
- Référentiel des cours du système éducatif togolais : `docs/references/ecole-gouv-tg-cours.md`.
- Primitifs et thème partagés : `packages/ui/src/primitives.tsx`, `packages/ui/src/styles.css`.
- Aucune donnée marketing, aucun témoignage ni tarification publique à inventer.

## Product Principles

1. **Fiabilité locale avant tout** : l’école doit pouvoir travailler sans coupure même sans Internet.
2. **Clarté opérationnelle** : chaque écran privilégie la lisibilité, la vitesse de saisie et des libellés français sans jargon.
3. **Sécurité par défaut** : le serveur (hub) fait foi pour les droits, la validation et l’intégrité des dossiers.
4. **Sobriété et cohérence** : les écrans partagent un socle commun (`@epe/ui`) pour limiter la charge cognitive du personnel.
