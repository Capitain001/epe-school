# HubEnrollment (hub-enrollment)

Service du modèle `HubEnrollment` (T1d-suite §4.2) : identité Ed25519 des hubs enrôlés pour une école côté cloud.

- `database/hub-enrollment.queries.ts` : lecture d'un enrôlement, hub actif d'une école, liste des hubs d'une école.
- `database/hub-enrollment.mutations.ts` : upsert `PENDING`, activation, révocation, mise à jour `lastSeenAt`.
- `server.ts` : point d'entrée serveur consommé par `modules/sync/{hubEnrollment,applyReplicationBatch}.ts`.
- ⚠ Un seul hub `ACTIVE` par école (index partiel dans `95_replication_journal.sql`). Hors journal de synchro.
