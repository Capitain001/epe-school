# SchoolMetricsSnapshot (school-metrics-snapshot)

Service du modèle `SchoolMetricsSnapshot` (T1d-suite Q2 / D20) : agrégats finance & effectifs poussés par le hub vers le cloud pour la vue fondateur.

- `database/school-metrics-snapshot.queries.ts` : lecture des agrégats par liste d'écoles.
- `database/school-metrics-snapshot.mutations.ts` : upsert atomique dans une transaction de réplication.
- `server.ts` : point d'entrée serveur consommé par `modules/sync/applyReplicationBatch.ts` et `modules/founder/founderOverview.ts`.
- ⚠ Hors journal de synchro.
