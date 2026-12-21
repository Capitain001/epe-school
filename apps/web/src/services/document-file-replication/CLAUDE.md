# DocumentFileReplication (document-file-replication)

Service du modèle `DocumentFileReplication` (T2b) : état de la copie cloud des **octets** d'une pièce jointe, par `(documentId, target)` — norme : `skills/service-module-pattern/SKILL.md`.

| Fichier | Rôle |
|---|---|
| `database/*.queries.ts` | `getFileReplicationStates(target)` — maintenance du hub, non cachée, toutes écoles |
| `database/*.mutations.ts` | `markFileReplicated`, `markFileReplicationFailed` (compteur d'échecs pour le backoff D18), `deleteFileReplicationStates` (purge des objets cloud) |
| `server.ts` | Seul point d'entrée, consommé par `modules/document/replicateDocumentFiles.ts` |

- Pas d'action, pas de cache, pas d'`index.ts` : aucun écran ne lit cet état.
- `documentId` sans FK (un `Document` n'est jamais supprimé en dur) ; `target` = `<endpoint>/<bucket>`.
- ⚠ Hors journal de synchro : l'état est propre au hub, il ne se réplique pas.
- Règles pures (clé cloud, ordre d'envoi, backoff) : `services/document/replication.policy.ts`.
