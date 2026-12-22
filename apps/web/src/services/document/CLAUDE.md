# Document (document)

Service du modèle `Document` : pièce jointe polymorphe (`resourceType` + `resourceId`, sans FK) dont le fichier vit sur le disque du hub — norme : skills/service-module-pattern/SKILL.md. Plan : `docs/tasks/document-storage.md` (T2a).

## Fichiers

| Fichier | Rôle |
|---------|------|
| `constants.ts` | Taille max, types, MIME, délais de purge (copie serveur ; égalité avec `packages/types/src/documents.ts` testée) |
| `files.policy.ts` | Règles pures : type par signature, DOCX sans décompression, nom nettoyé, en-têtes de téléchargement, quota |
| `policy.ts` | Droits purs : `canReadDocument` / `canCreateDocument` / `canRemoveDocument` (DOCUMENT + ressource rattachée, `DOCUMENT_MEDICAL`) |
| `purge.policy.ts` | Règles pures de purge (fichiers supprimés, orphelins) |
| `validation.ts` | Schémas Valibot (champs d'envoi, liste, suppression) |
| `cache.ts` | `DOCUMENT_GRAPH` ; les écritures invalident les listes par ressource |
| `actions/` | `getDocumentsAction`, `removeDocumentAction`, `updateDocumentTitleAction` (l'envoi passe par `POST /api/documents`) |
| `database/` | Requêtes et mutations Prisma (incrément conditionnel du stockage en SQL brut) |
| `server.ts` | Barrel server-only |

## Règles propres au service
- Le fichier est écrit AVANT la transaction (ligne + `usedStorage`) ; si elle échoue, il est supprimé. Un plantage entre les deux laisse un orphelin, purgé après une heure de grâce.
- Téléchargement par `documentId` uniquement : le client ne voit jamais `Document.path`.
- Le type annoncé par le client n'est jamais cru ; le nom affiché n'est jamais un nom de fichier sur disque.
- Orchestration dans `modules/document/` ; les routes `app/api/documents` ne font que du transport. Chaque service propriétaire expose son finder `find…ForDocument`.
- Suppression logique : le compteur est décrémenté tout de suite, le fichier physique part à 30 jours. Interdite pour un paiement ou une dépense approuvée/payée.
- `title` (optionnel, 80 caractères) sert d’en-tête de regroupement ; le modifier exige le droit de création.
