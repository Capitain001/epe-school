# HubEnrollmentCode (hub-enrollment-code)

Service du modèle `HubEnrollmentCode` (T1d-suite §4.2) : codes d'enrôlement jetables (15 min) générés par un ADMIN côté cloud.

- `database/hub-enrollment-code.queries.ts` : recherche par `codeHash`.
- `database/hub-enrollment-code.mutations.ts` : création d'un code et marquage atomique `usedAt` dans une transaction.
- `server.ts` : point d'entrée serveur consommé par `modules/sync/hubEnrollment.ts`.
- ⚠ Jamais de code en clair stocké ; hors journal de synchro.
