# Règles de résolution des conflits de synchronisation (D19)

> Référence normative issue de [sync-v2.md](../implementation/sync-v2.md) (T1d, décision D19).
> Principe fondamental : **le hub école est l'écrivain opérationnel unique** pendant une coupure Internet (D16) ; le cloud est un réplica d'agrégation en lecture seule pour toute école ayant un hub actif.

## Matrice par domaine

| Domaine | Entités concernées | Règle de résolution | Détail opérationnel |
|---|---|---|---|
| **Finance** | `Payment`, `PaymentAllocation`, `Expense`, `CashSession`, `PaymentTransaction` | **Ajout seul (append-only)** | Aucune suppression physique ni écrasement. Une erreur de saisie se corrige par écriture inverse (`canceledAt` + motif sur `Payment`, nouveau mouvement compensatoire). |
| **Notes & évaluations** | `Evaluation`, `Grade` | **Concurrence optimiste (D9) + rejet motivé** | Vérification stricte `baseUpdatedAt === server.updatedAt`. En cas de divergence → `CONFLICT_SERVER_WINS` + `currentUpdatedAt`. L'enseignant voit le conflit et choisit (reprendre la valeur serveur ou ressaisir). Jamais de « dernier écrivain gagne ». |
| **Appel / présences** | `Attendance` | **Concurrence optimiste + rejet motivé** | Même mécanisme (`baseUpdatedAt` vs `updatedAt`) dans `applyAttendanceOperation`. Règles métier (date du jour, créneau affecté) produisent un rejet définitif. |
| **Fiches personnes** | `Student`, `User`, `Guardian` | **Dernier écrivain par champ sur `seq` serveur** | L'horloge retenue est l'ordre monotone du serveur (`SyncCursor.lastSeq`), **jamais** l'horloge locale du client (qui peut dériver). |
| **Référentiel académique** | `AcademicYear`, `Term`, `Classroom`, `Subject`, `ClassSubject`, `TimePeriod`, `TimetableSlot`, `ClassCouncil` | **Le hub gagne** | Éditable uniquement sur le hub école ; propagé en lecture seule vers les clients enseignants (`GET /api/sync/pull`) et vers le cloud (`POST /api/sync/replicate`). |

## Idempotence & reprise sur panne (D18)
- Chaque lot poussé (client → hub ou hub → cloud) porte un `operationId` UUID v4/v7 et un `deviceId` (pour la réplication hub → cloud, `deviceId = hubId`).
- La table `SyncReceipt(schoolId, deviceId, clientMutationId)` garantit qu'un rejeu après timeout ne ré-applique jamais l'opération.
- Le curseur de réplication (`ReplicationCursor.lastReplicatedSeq`) n'avance **qu'après accusé explicite** du cloud.
- En cas de réinitialisation du hub (`hubLastSeq < cloudLastSeq`), le hub signale `reset: true` et se re-réplique intégralement depuis `seq = 0`.
