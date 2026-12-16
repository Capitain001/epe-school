---
name: service-module-pattern
description: Convention des modules sous src/services/ (actions/database/validation/types/cache/index/server) du projet scolaire (primaire → lycée, tenant = School). Utiliser AVANT d'écrire, modifier ou refactorer du code dans src/services/ — créer un service, ajouter une action serveur, exposer des fonctions via server.ts, placer une requête Prisma, ou décider où va la logique métier.
---

# Pattern des services (`src/services/<module>/`)

Référence vivante : [src/services/entity/](../../../src/services/entity/) (exemple commenté).
Réflexion domaine : voir [`src/services/SERVICE_CONTEXT.md`](../../../src/services/SERVICE_CONTEXT.md).
Carte modèle → service → clé de cache : **annexe A** en bas de ce fichier.

## Règle d'or

**1 modèle Prisma = 1 service.** Pas de sous-entités, pas de modèles croisés.
`prisma.<model>` ne vit que dans le service propriétaire de ce modèle.

## Tenant = `School`

Le tenant de ce projet est **l'école** (`School`), pas l'`Organization`
(simple regroupement de gouvernance, jamais un scope de données).

- Le scope s'appelle **`schoolId`** partout : actions, database, cache, audit.
  Le mot `orgId` n'existe pas dans ce projet.
- Better Auth authentifie la session ; l'identité vient de `auth.api.getSession`
  côté serveur, jamais d'un id envoyé par le client.
- `schoolId` = **école active de la session** (`Session.activeSchoolId`),
  revérifiée à chaque requête contre une ligne `UserSchool` **ACTIVE** pour
  l'utilisateur authentifié.
  Jamais lu depuis le body, la query string, un header ou un cookie client.
- Un utilisateur peut avoir plusieurs écoles (un parent surtout) : tout est
  toujours résolu pour l'école active, jamais « toutes mes écoles ».
- Better Auth est l'unique fournisseur d'authentification de ce projet :
  ne pas ajouter de flux, de dépendance ou de métadonnées Supabase.

## Arborescence cible

```
src/services/<module>/
  CLAUDE.md              # Contexte du service : rôle, fichiers, extensions, invariants
  index.ts               # Barrel public (client-safe) : export * actions + types — JAMAIS database
  server.ts              # Barrel server-only (optionnel) : import "server-only" + exports database pour autres services/modules
  actions/               # JAMAIS actions.ts à la racine — toujours ce dossier
    index.ts             # Barrel : export * de tous les fichiers d'actions
    <model>.mutations.ts # "use server" — mutations serveur
    <model>.queries.ts   # "use server" — lectures (wrappent auth + schoolId)
  database/
    index.ts             # Barrel interne : export * queries + mutations
    <model>.queries.ts   # Lectures Prisma + "use cache" + cacheTag + cacheLife
    <model>.mutations.ts # Écritures Prisma + invalidateEvent

    ## Optionnels, créer au besoin :
    <model>.analytics.ts # Fonctions légères liées aux statistiques (moyennes, rangs, impayés…)
    <model>.rpc.ts       # Appels de fonctions RPC (Postgres)

  cache.ts               # <SERVICE>_GRAPH : événement → tags à invalider
  constants.ts           # Constantes du domaine (enums, labels, valeurs par défaut)
  validation.ts          # Schémas Valibot (jamais Zod)
  types.ts               # DTOs : Awaited<ReturnType<typeof fn>>
```

## Couches

### `actions/<model>.queries.ts` — lectures exposées au frontend

- `"use server"` en tête de fichier.
- Fait : auth (via `authAccess` par défaut) → `schoolId` depuis la session
  UNIQUEMENT → appel `database/` → retour `{ data }` / `{ error: string }`.
- Préfixe **`get`** (jamais `list`), suffixe **`Action`** : `getStudentsAction`.
- Les ids métier (`classroomId`, `studentId`…) arrivent en paramètre — l'action
  ne résout jamais son propre contexte métier (SERVICE_CONTEXT §5-6).

Le point d'entrée d'auth montré ci-dessous est un contrat cible, pas un import
déjà disponible dans ce dépôt. Vérifier le chemin réel du helper avant de le
référencer dans un nouveau service.

```ts
'use server'
import { authAccess } from '@/services/auth'
import { ERRORS } from '@/config'
import { getClassrooms } from '../database'

export async function getClassroomsAction(academicYearId: string) {
  const auth = await authAccess({ permission: { resource: 'CLASSROOM', action: 'READ' } })
  if (!auth.data) return { error: auth.error }
  const { schoolId } = auth.data

  try {
    return { data: await getClassrooms(schoolId, academicYearId) }
  } catch (e) {
    return { error: e instanceof Error ? e.message : ERRORS.SERVER }
  }
}
```

### `actions/<model>.mutations.ts` — écritures

- Même directive, même retour `{ data }` / `{ error }`.
- Ordre : auth (via le helper Better Auth du projet, ou ses primitives serveur
  composées à la main si le cas le justifie) →
  `v.safeParse` (Valibot) → `database/` → audit si critique.
- Pas de Prisma direct. Pas de logique métier — orchestre seulement.

```ts
'use server'
import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { createClassroomSchema } from '../validation'
import type { CreateClassroomInput } from '../validation'
import { createClassroom } from '../database'

// ✅ correct
export async function createClassroomAction(input: CreateClassroomInput) {
  const auth = await authAccess({ permission: { resource: 'CLASSROOM', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }
  const { schoolId } = auth.data

  const parsed = v.safeParse(createClassroomSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }
  // parsed.output: CreateClassroomOutput

  const classroom = await createClassroom({ ...parsed.output, schoolId })
  return { data: classroom }
}

// ❌ à éviter
export async function createClassroomAction(input: unknown) { ... }
```

#### Update — id + payload validés ensemble

- Norme V2 : l'action `update` reçoit `{ <model>Id, data }` — jamais l'id
  et le payload séparés en deux paramètres de fonction.
- L'`Input` de l'action est le type **englobant** exporté par
  `validation.ts` (`UpdateClassroomInput`, id compris) — jamais
  `{ classroomId: string; data: unknown }`. Le compilateur doit pouvoir
  vérifier la forme de l'appel côté hook, avant même `v.safeParse`.
- Un seul `v.safeParse` sur l'input entier (id + data) — l'id ne doit
  jamais traverser l'action comme simple `string` non vérifiée.

```ts
'use server'
import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { updateClassroomSchema } from '../validation'
import type { UpdateClassroomInput } from '../validation'
import { updateClassroom } from '../database'

// ✅ correct — id validé (uuid) au même titre que data
export async function updateClassroomAction(input: UpdateClassroomInput) {
  const auth = await authAccess({ permission: { resource: 'CLASSROOM', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }
  const { schoolId } = auth.data

  const parsed = v.safeParse(updateClassroomSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }
  // parsed.output: { classroomId: string; data: UpdateClassroomDataOutput }

  const classroom = await updateClassroom(parsed.output.classroomId, schoolId, parsed.output.data)
  return { data: classroom }
}

// ❌ à éviter — id non typé/non validé, data non typée
export async function updateClassroomAction(input: { classroomId: string; data: unknown }) { ... }
```

### `authAccess` — helper d'auth pour le cas courant

Couvre le cas standard : session Better Auth + appartenance active à l'école +
droit requis en un appel. À privilégier dans `actions/` dès que ce helper existe.

**État du dépôt :** Better Auth est configuré dans `src/lib/auth.ts` avec le
plugin Bearer et `activeSchoolId` en lecture seule côté client. Le handler est
`src/app/api/auth/[...all]/route.ts`. `authAccess` est implémenté et exporté par
`src/services/auth`; il vérifie la session, l'école active, les appartenances
actives, les rôles et les permissions.

Le dossier de permissions fourni en référence (`auth/persmission/acces.ts`)
illustre la séparation session / autorisation : il s'appuie sur `getUserInfo`
et `getAuthorization`. Son contrat exact (`requiredRole`,
`requiredFunction`, `orgId`) appartient à son autre application et ne doit pas
être recopié tel quel ici. Dans EPE, le scope est `schoolId` et les permissions
sont définies par le schéma Prisma courant.

```ts
import { authAccess } from '@/services/auth'

// Droit fin accordé via les fonctions attribuées à l'utilisateur dans l'école
const auth = await authAccess({ permission: { resource: 'PAYMENT', action: 'CREATE' } })
if (!auth.data) return { error: auth.error }
const { user, schoolId, roles, isOwnershipScoped } = auth.data
// roles: UserRole[]; isOwnershipScoped indique qu'un filtre de propriété est obligatoire.

// Restriction supplémentaire par type de profil
const auth = await authAccess({ roles: ['TEACHER'] })
```

Le helper EPE applique, dans cet ordre :

1. Obtenir la session avec Better Auth côté serveur
   (`auth.api.getSession({ headers: await headers() })`) et refuser une session
   absente ou sans `user.id`.
2. Résoudre l'école active depuis le contexte de session serveur, puis vérifier
   dans Prisma qu'une appartenance `UserSchool` lie cet utilisateur à cette
   école avec `status: ACTIVE`. Ne jamais choisir arbitrairement la première
   école ni faire confiance à un `schoolId` client.
3. Lire tous les rôles depuis ces appartenances. Pour `permission`, vérifier dans
   cette même école les fonctions de l'utilisateur (`UserFunction`), puis les
   permissions correspondantes (`Function` → `Permission`). Une absence de
   permission est un refus. Ne pas stocker ces droits dans les métadonnées de
   session comme source d'autorité.
4. Appliquer les règles de rôle explicites du projet et retourner un résultat
   discriminé `{ data: { user, schoolId, roles, isOwnershipScoped } }` ou
   `{ error }`. Les accès de propriété (élève, parent, classes assignées)
   restent à vérifier dans le `where` Prisma du service ; une permission ne
   remplace jamais ce scope.

**Modèle d'accès** (rôle = type de profil, droits = fonctions) :

| Rôle | Règle |
|---|---|
| `ADMIN`, `DIRECTOR` | Accès total implicite : passent toute vérification `permission`/`roles`. Jamais verrouillés dehors. |
| `PERSONNEL` | **Aucun droit par défaut.** Il faut une `Permission` (via `UserFunction` → `Function` → `Permission`), union de toutes ses fonctions. |
| `TEACHER`, `PARENT`, `STUDENT` | Socle de **propriété** (ses classes, ses enfants, ses propres données) appliqué dans `database/` par le `where` ; `permission` s'ajoute si l'utilisateur a des fonctions (ex. enseignant + « Censeur »). |

- `permission` = `{ resource: PermissionResource, action: PermissionAction }`
  (enums de `prisma/schemas/tenant.prisma`). Les permissions sont reliées à
  `Function` puis `UserFunction`, toutes deux scopées par `schoolId`.
  Absence de ligne = refus.
- `roles` = liste blanche de `UserRole` ; `ADMIN`/`DIRECTOR` passent toujours.
- `ownershipRoles` autorise ces rôles sans permission, mais retourne
  `isOwnershipScoped: true`. Le service doit alors filtrer les ressources
  appartenant à l'utilisateur (par exemple, les créneaux de l'enseignant).
- Avec `permission` et `roles`, les deux vérifications se combinent (ET logique).
- Toujours discriminer avec `if (!auth.data)` — jamais `if (auth.error)`.
- Sans option : vérifie uniquement session + `schoolId` + `UserSchool` active.
- Le type de `auth.data.user` doit refléter les champs réellement garantis
  par la résolution serveur ; au minimum, son `id` est requis. Ne rends pas
  artificiellement `name` obligatoire : `User` (la personne) n'a que `firstName` / `lastName` ; `AuthUser.name` n'est jamais lu par l'app.
- Si une vérification d'abonnement ou de module est ajoutée, elle doit porter
  sur l'école active concernée et
  rester distincte de l'authentification et des permissions.

**Le droit ne remplace pas le scope.** `permission: PAYMENT/READ` dit
« peut lire les paiements » — pas « de quelle école ». Le `schoolId` du `where`
reste obligatoire, et la propriété (enseignant → ses classes, parent → ses
enfants) se vérifie dans la requête, pas dans la permission.

**Quand ne pas l'utiliser** — composer les primitives serveur d'authentification,
d'appartenance et d'autorisation (une fois créées) si :
- l'action n'exige pas de `schoolId` (rare : connexion, choix de l'école
  active, acceptation d'une invitation) — `authAccess` échoue si `schoolId`
  est absent ;
- la logique d'autorisation ne suit pas le schéma
  `auth → schoolId → rôle/permission` (checks conditionnels, flux multi-rôles) ;
- un besoin ponctuel de contrôle fin sur l'ordre des vérifications.

### Audit log — actions critiques

**Fire-and-forget** : `logAuditAsync` ne bloque pas la réponse.
Appelé **après** le retour de la mutation, avant le `return { data }`.
Toujours avec `schoolId` (l'`AuditLog` n'a aucune FK : il survit à la
suppression de l'école/utilisateur).

**Quand auditer :** `DELETE`/`remove*` toujours ; `UPDATE` sensible ; `CREATE` critique.
**Toujours audités (domaine scolaire) :** annulation de paiement, clôture de
caisse, correction de présence, modification/déverrouillage de notes,
validation de dépense, changement de rôle/fonction, `EXPORT`.
**Quand ne pas auditer :** `CREATE` courant ; queries — jamais.

### `database/<model>.queries.ts` — lectures

- `"use cache"` comme première instruction du corps de fonction.
- `cacheTag()` + `cacheLife()` importés de **`next/cache`** ; `CACHE` depuis
  `@/cache/server/key`.
- **`schoolId` est un PARAMÈTRE de la fonction** (jamais lu dans la fonction via
  session/headers) : il fait partie de la clé de cache `use cache`, c'est ce qui
  empêche un cache d'une école d'être servi à une autre.
- Tags : `CACHE.<KEY>(schoolId)` pour la liste, + `CACHE.<KEY>(schoolId, id)` pour le détail.
- `select` explicite — jamais `findMany({})` sans select.
- `schoolId` + `deletedAt: null` (si soft delete) dans `where`.
- Verbes : `get<Model>` (détail) / `get<Models>` (liste).
- Paramètres contextuels : `classroomId`, pas `id`.
- Modèles **sans** `schoolId` propre (`Guardian`, `GuardianStudent`, `Message`,
  `ChannelMember`) : scoper par la relation (`where: { student: { schoolId } }`,
  `where: { channel: { schoolId } }`).

```ts
import { cacheLife, cacheTag } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { CACHE } from '@/cache/server/key'

export async function getClassrooms(schoolId: string, academicYearId: string) {
  'use cache'
  cacheTag(CACHE.CLASSROOM(schoolId))
  cacheLife(CACHE.CLASSROOM.life)

  return prisma.classroom.findMany({
    where: { schoolId, academicYearId, deletedAt: null },
    select: { id: true, name: true, maxStudents: true, gradeLevelId: true, seriesId: true },
    orderBy: { name: 'asc' },
  })
}
```

### `database/<model>.mutations.ts` — écritures

- `tryConstraint()` autour de chaque appel Prisma (erreurs DB lisibles).
  Il doit traduire **P2003** (FK composite : parent d'une autre école) en
  message métier (« Référence introuvable dans cette école ») et **P2002**
  (unicité : matricule, reçu, nom de classe…).
- `invalidateEvent('EVENT_NAME', schoolId, id?)` après chaque mutation réussie.
- `schoolId` dans le `where` (multi-tenant strict) **et** dans le `data` à la
  création.
- `remove*` = soft delete (`deletedAt: new Date()`), `delete*` = hard delete (rare).
  Les modèles **sans** soft delete et à historique (`Payment`, `Attendance`,
  `AuditLog`) n'ont ni `remove*` ni `delete*` — voir « Règles du domaine ».
- Pas de `Promise<>` explicite — TypeScript infère.
- `update<Model>` prend `(classroomId, schoolId, data)` en paramètres séparés —
  `data` est typé `UpdateClassroomDataOutput` (le payload seul, sans id),
  jamais `UpdateClassroomOutput` (forme englobante `{ classroomId, data }`
  côté validation — cf. `validation.ts`).

```ts
// reçoit directement le type Output de validation.ts
import { prisma } from '@/lib/prisma'
import { tryConstraint } from '@/utils/server/prisma'
import { invalidateEvent } from '@/cache/server/graph'
import type { CreateClassroomOutput } from '../validation'

export async function createClassroom(data: CreateClassroomOutput & { schoolId: string }) {
  const classroom = await tryConstraint(prisma.classroom.create({
    data, // schoolId + academicYearId + gradeLevelId… en SCALAIRES (voir « FK composites »)
    select: { id: true, name: true },
  }))

  await invalidateEvent('CLASSROOM_CREATED', data.schoolId)
  return classroom
}
```

```ts
// update — data typé UpdateClassroomDataOutput (payload seul, sans id)
import type { UpdateClassroomDataOutput } from '../validation'

export async function updateClassroom(classroomId: string, schoolId: string, data: UpdateClassroomDataOutput) {
  const classroom = await tryConstraint(prisma.classroom.update({
    where: { id: classroomId, schoolId },
    data,
    select: { id: true, name: true },
  }))

  await invalidateEvent('CLASSROOM_UPDATED', schoolId, classroomId)
  return classroom
}
```

#### FK composites — isolation garantie par la DB

Toute relation vers une table scopée est une FK composite
`(xxxId, schoolId) → X(id, schoolId)`. Conséquences dans le code :

- **Créer avec les ids parents en scalaires + `schoolId`** (input « unchecked »).
  Jamais de `connect` imbriqué sur une relation composite.
- Un id parent d'une autre école est refusé par la DB (**P2003**) : ce n'est
  pas une raison de supprimer le `schoolId` des `where`, c'est une 2ᵉ barrière.
- Relations optionnelles : `onDelete: Restrict` (jamais `SetNull`) — ne pas
  compter sur une mise à NULL automatique.
- Les ids polymorphes **sans FK** (`Document`, `ApprovalRequest`, `Note.targetId`,
  `Share`, `Comment`) : vérifier `resourceId ∈ schoolId` **avant** l'écriture,
  en appelant l'export `server.ts` du service propriétaire de la cible
  (ex. `existsInSchool(schoolId, id)`), jamais `prisma.<cible>` depuis un autre service.
- Acteurs (`recordedById`, `cashierId`, `invitedById`…) : `User` est global —
  vérifier une ligne `UserSchool` ACTIVE dans `schoolId` avant d'écrire.

### Règles du domaine scolaire

- **`Payment`** : jamais supprimé. Annulation = `cancelPayment` (`canceledAt` +
  `cancelReason`, **obligatoire**), événement `PAYMENT_CANCELED`, audit toujours.
  Solde = `amountDue - discount - Σ paiements non annulés` : **calculé**, jamais stocké.
  `receiptNumber` généré **dans la transaction** d'écriture, numérotation PAR
  école (`@@unique([schoolId, receiptNumber])`), réessai sur P2002.
- **`CashSession`** : une session ouverte par caissier (garde applicative) ; un
  paiement espèces se rattache à la session ouverte ; clôture = audit.
- **`Attendance`** : pas de `remove*`. Correction = `update` + audit. L'enseignant
  ne pointe que ses propres créneaux (propriété vérifiée dans la requête via `slot.teacherId`).
- **`Evaluation` / `Grade`** : `isLocked` → toute écriture de note est refusée
  **dans la même transaction** que la lecture du verrou. Correction après
  verrouillage = `ApprovalRequest`. Moyennes et rangs : **calculés à la volée**
  (`*.analytics.ts`), jamais stockés.
- **`Enrollment`** : une inscription ACTIVE par élève et par année (garde
  applicative). Changement de classe = clôture (`leftAt` + `status`) + nouvelle ligne.
- **`Student`** : `matricule` généré à l'admission, unique par école, jamais null.
- **`Invitation`** : `token` généré par l'app (`crypto.randomUUID()`), jamais par la DB.
- **Soft delete** (`deletedAt`) : `School`, `User`, `Teacher`, `Student`,
  `Enrollment`, `Classroom`, `Evaluation`, `TimetableSlot`, `FeeStructure`,
  `ExpenseCategory`, `Expense`, `Document`, `Channel`, `Note`. Tout autre
  modèle : pas de `deletedAt` dans le `where`.

### `cache.ts`

- `<SERVICE>_GRAPH` : map événement → fonction `(schoolId, id?) => tags[]`.
- **Enregistrement** : importé dans `src/cache/server/graph.ts` et spreadé dans
  `CACHE_GRAPH`. Le registre de clés `CACHE` vit dans `src/cache/server/key.ts`
  (zéro dépendance service). **`cache.ts` importe `CACHE` depuis `@/cache/server/key`,
  JAMAIS depuis `graph.ts`** (cycle d'imports → « Cannot access '<X>_GRAPH'
  before initialization »).
- Nom d'événement : `<MODEL>_CREATED` / `_UPDATED` / `_REMOVED` / `_DELETED`
  (+ événements métier : `PAYMENT_CANCELED`, `CASH_SESSION_CLOSED`…).
- Cross-service : invalider aussi les tags des services dont les queries
  incluent cette donnée dans leur `select`.

```ts
// src/services/enrollment/cache.ts
import { CACHE } from '@/cache/server/key'

export const ENROLLMENT_GRAPH = {
  ENROLLMENT_CREATED: (schoolId: string) => [
    CACHE.ENROLLMENT(schoolId),
    CACHE.CLASSROOM(schoolId),    // effectifs
    CACHE.STUDENT_FEE(schoolId),  // frais attribués à l'inscription
  ],
  ENROLLMENT_UPDATED: (schoolId: string, enrollmentId: string) => [
    CACHE.ENROLLMENT(schoolId),
    CACHE.ENROLLMENT(schoolId, enrollmentId),
  ],
}
```

- **Nouvelle entité cachée** : (1) une ligne dans `CACHE` (`key.ts`),
  (2) `<SERVICE>_GRAPH` dans `cache.ts`, (3) import + spread dans `graph.ts`.

### Cache client (React Query) — `src/cache/client/`

- `engine.ts` (générique) + `key.ts` (registre `CACHE_KEYS`).
- Les clés ne contiennent pas le `schoolId` : **au changement d'école active,
  vider tout le cache client** (`queryClient.clear()`). Un parent multi-écoles
  ne doit jamais voir les données de l'école précédente. Si une clé doit
  coexister entre écoles, y mettre `schoolId` en premier segment.

### `constants.ts`

- Constantes enum : `as const satisfies readonly EnumType[]` — vérif compile-time.
- Labels : `Record<ConstantType, string>`.

### `validation.ts`

- **Valibot uniquement** — jamais Zod.
- IDs : `pipe(string(), uuid('Message'))` — tous les IDs sont UUID.
- **`schoolId` n'est jamais dans un schéma de validation** : il vient de la
  session, l'action l'injecte. Un `schoolId` dans l'input UI est une faille.
- Schéma typé par `types.ts` : `satisfies Record<keyof CreateClassroomData, unknown>` — toute divergence avec le modèle Prisma casse la compilation.
- Champ optionnel/nullable en DB → `v.optional(v.nullable(...))`.
- Champ JSON : pas de `v.nullable()` — Prisma type le null JSON via un sentinel (`NullableJsonNullValueInput`), pas `null` littéral.
- Montants (`Decimal(12,2)`) : valider en `string`/`number` positif et convertir
  côté `database/` ; jamais de `float` calculé côté client pour un solde.
- Toujours exporter **`InferInput` et `InferOutput`** pour chaque schéma.

```ts
import * as v from 'valibot'
import type { Prisma } from '@/generated/prisma/client'
import type { CreateClassroomData, UpdateClassroomData } from './types'

const jsonValue = v.custom<Prisma.InputJsonValue>(() => true) // JSON libre, pas de schéma de forme imposé

export const createClassroomSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.minLength(1, 'Nom requis'), v.maxLength(100)),
  maxStudents: v.optional(v.nullable(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(200)))),
  academicYearId: v.pipe(v.string(), v.uuid('ID invalide')),
  gradeLevelId: v.pipe(v.string(), v.uuid('ID invalide')),
  seriesId: v.optional(v.nullable(v.pipe(v.string(), v.uuid('ID invalide')))),
  mainTeacherId: v.optional(v.nullable(v.pipe(v.string(), v.uuid('ID invalide')))),
} satisfies Record<keyof CreateClassroomData, unknown>)

export type CreateClassroomInput  = v.InferInput<typeof createClassroomSchema>  // Input UI
export type CreateClassroomOutput = v.InferOutput<typeof createClassroomSchema> // Output validé
```

#### Update — `validateWithId` (norme V2)

Un update touche toujours deux choses de nature différente : un **id**
(identité, jamais un champ métier) et un **payload** (champs métier
modifiables, tous `optional`). Ces deux éléments sont validés **ensemble**,
dans un seul `v.safeParse`, via le helper `validateWithId` :

```ts
// @/utils/server/validation.ts
export function validateWithId<
  const TIdField extends string,
  TDataSchema extends v.GenericSchema
>(idField: TIdField, dataSchema: TDataSchema) { /* ... */ }
```

- **Deux schémas exportés, jamais un seul** :
  1. `update<Model>DataSchema` — le **payload seul** (sans id), typé
     Prisma via `satisfies Record<keyof Update<Model>Data, unknown>`, tous
     champs `optional` (update partiel).
  2. `update<Model>Schema` — le schéma **englobant**, construit via
     `validateWithId('<model>Id', update<Model>DataSchema)`. C'est LUI
     que l'action passe à `v.safeParse`.
- **Quatre types exportés** pour l'update, pas deux :
  `Update<Model>DataInput` / `Update<Model>DataOutput` (payload seul) et
  `Update<Model>Input` / `Update<Model>Output` (forme englobante
  `{ <model>Id, data }`). Ne jamais réutiliser le même nom pour les deux
  formes ailleurs dans le service (hooks compris).
- `<model>Id` n'appartient jamais à `Update<Model>Data` — validé à part, dans
  le schéma englobant.
- **Champs non modifiables par update** (ancres de l'historique) : ne pas les
  mettre dans `Update<Model>Data` — ex. `Enrollment.studentId/classroomId`
  (changement de classe = nouvelle inscription), `Payment.studentFeeId/amount`
  (paiement immuable), `Attendance.enrollmentId/slotId`.

```ts
export const updateClassroomDataSchema = v.object({
  name: v.optional(v.pipe(v.string(), v.trim(), v.minLength(1, 'Nom requis'), v.maxLength(100))),
  maxStudents: v.optional(v.nullable(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(200)))),
  gradeLevelId: v.optional(v.pipe(v.string(), v.uuid('ID invalide'))),
  seriesId: v.optional(v.nullable(v.pipe(v.string(), v.uuid('ID invalide')))),
  mainTeacherId: v.optional(v.nullable(v.pipe(v.string(), v.uuid('ID invalide')))),
} satisfies Record<keyof UpdateClassroomData, unknown>)

export type UpdateClassroomDataInput  = v.InferInput<typeof updateClassroomDataSchema>
export type UpdateClassroomDataOutput = v.InferOutput<typeof updateClassroomDataSchema>

export const updateClassroomSchema = validateWithId('classroomId', updateClassroomDataSchema)

export type UpdateClassroomInput  = v.InferInput<typeof updateClassroomSchema>  // { classroomId: string; data: UpdateClassroomDataInput }
export type UpdateClassroomOutput = v.InferOutput<typeof updateClassroomSchema> // { classroomId: string; data: UpdateClassroomDataOutput }
```

- L'action accepte `UpdateClassroomInput` (forme englobante) comme paramètre
  — jamais `{ classroomId: string; data: unknown }`.
- Après `v.safeParse()` réussi, `parsed.output.classroomId` et
  `parsed.output.data` sont typés précisément — passés séparément à
  `database/` (`updateClassroom(classroomId, schoolId, data)`).
- **Jamais `input: unknown`** sur une action — toujours le type `Input` du schéma.
- Format attendu : `v.safeParse`, pas `v.parse`.

### `types.ts`

- Naming DTO : **nom de la fonction + `Dto`** — ex. `getClassrooms` → `GetClassroomsDto`.
- `generated.types.ts` : auto-généré (`npx tsx scripts/generate/types/types.ts <service>`), source des DTOs de lecture.
- `types.ts` : re-export des générés + types manuels — notamment `Create<Model>Data`/`Update<Model>Data`, dérivés de Prisma, qui typent ensuite `validation.ts`.
- Les `Create…Data` dérivent de l'**`UncheckedCreateInput`** (ids scalaires —
  nécessaire aux FK composites) et **omettent `schoolId`** (injecté par l'action).

```ts
// generated.types.ts
import { getClassrooms } from './database'

export type GetClassroomsDto = Awaited<ReturnType<typeof getClassrooms>>
```

```ts
// types.ts
export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateClassroomData = Pick<
  Prisma.ClassroomUncheckedCreateInput,
  'name' | 'maxStudents' | 'academicYearId' | 'gradeLevelId' | 'seriesId' | 'mainTeacherId'
>
export type UpdateClassroomData = Partial<
  Omit<CreateClassroomData, 'academicYearId'> // l'année d'une classe ne change pas
>
```

### `CLAUDE.md`

- Rôle, table des fichiers, points d'extension (⚠), invariants.
- Mis à jour à CHAQUE évolution du service — il fait partie du livrable.

### `index.ts` (racine — barrel public)

Point d'entrée public et client-safe (`@/services/<module>`). Ne doit **jamais** ré-exporter `database/` ni de helpers serveur (sinon un composant client important un type ou une action depuis le barrel tire Prisma ou `next/headers` dans son graphe de modules).

```ts
export * from './actions'
// database/ est interne au service — jamais exporté dans index.ts
export * from './types'
```

### `server.ts` (racine — barrel server-only)

Point d'entrée dédié aux consommateurs **serveur** externes au service (`@/services/<module>/server`) : autres services (`src/services/*/database/`), modules serveur (`src/modules/*`), ou orchestrateurs transactionnels (`tx`).
Référence : [`docs/techs/module-server-entrypoints.md`](../../techs/module-server-entrypoints.md).

- Commence **toujours** par `import 'server-only'`.
- Ré-exporte les fonctions de `./database` destinées à la composition inter-services (`export * from './database'` par défaut, ou exports nommés quand seul un sous-ensemble — ex. primitives `ensure*` / `existsInSchool` / fonctions prenant `tx` — doit être exposé).
- Ne contient **jamais** les Server Actions (`actions/` reste dans `index.ts`).
- Les mutations exposées avec `tx` n'invalident pas le cache en interne : l'orchestrateur appelant déclenche `invalidateEvent` après le commit de la transaction.
- Orchestrations typiques du domaine (transaction dans l'orchestrateur, services
  propriétaires via `server.ts`) : **inscription** (Enrollment + StudentFee par
  FeeStructure de niveau/série), **encaissement** (Payment + numéro de reçu +
  rattachement CashSession), **clôture de caisse**.

```ts
// src/services/<module>/server.ts
import 'server-only'

export * from './database'
// ou exposition ciblée :
// export { getStudents, existsInSchool } from './database'
```

## Contraintes absolues

- `schoolId` extrait de la **session serveur** UNIQUEMENT — jamais du body/query/headers/cookies client.
- Tout `where` Prisma scopé par `schoolId` (multi-tenant strict) — y compris sur
  les tables enfants (`Enrollment`, `Grade`, `Attendance`… portent leur propre `schoolId`).
- Création : `schoolId` + ids parents en **scalaires** (FK composites) — pas de `connect`.
- Une fonction `use cache` reçoit `schoolId` en **paramètre**.
- TypeScript strict — jamais `any`. Inférer depuis le code existant.
- `"use server"` uniquement dans `actions/` — jamais sur les utilitaires.
- Prisma uniquement dans `database/` — jamais dans les actions ou composants.
- **`database/` est interne au service** — jamais importé en chemin profond (`@/services/<module>/database/...`) en dehors de `src/services/<module>/`. Les autres services ou modules serveur passent par `@/services/<module>/server` (`server.ts`). Ni pages, ni composants, ni hooks n'importent `server.ts` ou `database/`.
- **Tout le frontend (pages RSC incluses) appelle uniquement `actions/`** (via `@/services/<module>`) — c'est la couche qui porte l'auth, le `schoolId` et le scoping multi-tenant.
- **Jamais de `actions.ts` à la racine d'un service** — uniquement le dossier `actions/`. (Exception unique : services d'infrastructure sans modèle, comme `auth` — documentée dans leur CLAUDE.md.)
- **Jamais de type de retour explicite `Promise<...>` sur les actions** — laisser TypeScript inférer.
- **Update : id + data validés dans un seul `v.safeParse`**, via `validateWithId` — jamais deux paramètres de fonction séparés (`(classroomId: string, data: unknown)`) sur une action.
- Pas d'imports/variables inutilisés.
- Variables locales : `entity_` quand le nom naturel est un mot réservé.

## Checklist nouveau service

1. `database/<model>.queries.ts` — lectures avec `"use cache"` (`schoolId` en paramètre).
2. `database/<model>.mutations.ts` — écritures avec `invalidateEvent` (ids parents en scalaires).
3. `database/index.ts` — `export *`.
4. Cache : ligne dans `CACHE` (`src/cache/server/key.ts`) + `cache.ts` (`<SERVICE>_GRAPH`) + import/spread dans `src/cache/server/graph.ts`.
5. `constants.ts` — si enums ou labels.
6. `validation.ts` — schémas Valibot pour les entrées mutables (update via `validateWithId`), sans `schoolId`.
7. `actions/<model>.queries.ts` + `actions/<model>.mutations.ts` (`authAccess` avec la bonne `permission`).
8. `actions/index.ts` — `export *`.
9. `types.ts` — DTOs `<FnName>Dto`.
10. `index.ts` — barrel racine public (actions + types).
11. `server.ts` — (si consommé par d'autres services/modules serveur) `import 'server-only'` + ré-export de `./database`.
12. `CLAUDE.md` — contexte du service.
13. Ownership dans `SERVICE_CONTEXT.md` + régénérer `.api/`.
14. Si la ressource est protégée par des fonctions : vérifier qu'une valeur
    existe dans `PermissionResource`, et l'ajouter aux fonctions seedées.

## Anti-patterns

- Prisma dans pages/composants/actions.
- `schoolId` oublié dans un `where` (y compris sur une table enfant).
- `orgId` dans le code (le projet n'a pas d'`orgId` — tenant = `School`).
- `schoolId` accepté depuis l'input UI / dans un schéma Valibot.
- `schoolId` lu **dans** une fonction `use cache` (session, headers) au lieu d'être un paramètre.
- `connect` imbriqué sur une relation composite — passer les scalaires.
- `id` comme nom de paramètre sans contexte (`classroomId`, `studentId`, etc.).
- `softDelete*` comme nom de fonction (utiliser `remove*`).
- `remove*`/`delete*` sur `Payment`, `Attendance`, `AuditLog` (annuler / corriger + audit).
- Solde, moyenne ou rang **stockés** en base (toujours calculés).
- Vérifier un droit par `role === 'ACCOUNTANT'` & co : ces rôles n'existent plus.
  Les droits passent par `permission` (fonctions) ; seuls `ADMIN`/`DIRECTOR`
  sont implicites.
- Permission de lecture utilisée à la place du scope de propriété (parent qui
  lit un enfant qui n'est pas le sien, enseignant qui lit une classe non affectée).
- `any` ou type manuel au lieu d'inférer depuis la query.
- `database.ts` ET dossier `database/` coexistants (shadowing Node).
- Mutation cachée derrière un nom `get*`.
- Préfixe `list*` sur une action (toujours `get*`).
- Sous-entités dans un service — chaque modèle a son propre service.
- Import direct de `database/` en dehors du service (utiliser `server.ts`) ou ré-export de `database/` dans `index.ts`.
- `cache.ts` qui importe `CACHE` depuis `graph.ts` (cycle) — toujours depuis `key.ts`.
- Cache React Query non vidé au changement d'école active.
- `actions.ts` à la racine d'un service à modèle.
- Service sans `CLAUDE.md` ou avec un `CLAUDE.md` obsolète.
- `v.parse` dans une action (préférer `v.safeParse` pour un retour d'erreur explicite).
- `if (auth.error)` au lieu de `if (!auth.data)` pour discriminer le retour de `authAccess`.
- **Update sans `validateWithId`** : id passé en `string` brute non validée
  au lieu d'être vérifiée `uuid()` au même titre que `data`.
- **`data: unknown`** (ou tout paramètre d'action non typé par l'`Input`
  du schéma) — le compilateur doit pouvoir vérifier l'appel avant même `v.safeParse`.
- **Réutiliser le même nom de type pour la forme englobante et le payload
  seul** d'un update — toujours distinguer `Update<Model>Input`/`Output`
  (englobant) de `Update<Model>DataInput`/`DataOutput` (payload seul).

---

## Annexe A — Carte modèle → service → cache

Un modèle = un service (kebab-case). Clé = entrée de `CACHE` ; durée = profil
`CACHE_LIFE` (LONG = référentiel stable, MEDIUM = défaut, SHORT = transactionnel).
`—` = pas de cache.

| Domaine | Modèle → service | Clé (durée) | Notes |
|---|---|---|---|
| Tenant | `School` → `school` | `SCHOOL` (LONG) | soft delete |
| | `UserSchool` → `user-school` | `USER_SCHOOL` (MEDIUM) | rôle + statut ; coupe l'accès à UNE école |
| | `User` → `user` | `USER` (MEDIUM) | **global** : scoper via `UserSchool` |
| | `SchoolUsage` → `school-usage` | `SCHOOL_USAGE` (SHORT) | compteurs 1-1 |
| | `Subscription` → `subscription` | `SUBSCRIPTION` (MEDIUM) | schéma `billing`, ancré sur School |
| | `Plan` → `plan` | `PLAN` (LONG) | schéma `billing`, **global** : `CACHE.PLAN()` |
| | `Invitation` → `invitation` | `INVITATION` (MEDIUM) | token applicatif |
| | `ApprovalRequest` → `approval-request` | `APPROVAL_REQUEST` (MEDIUM) | polymorphe, `resourceId ∈ schoolId` |
| | `Document` → `document` | `DOCUMENT` (MEDIUM) | polymorphe, soft delete |
| | `AuditLog` → `audit-log` | — | immuable, écriture seule via `logAuditAsync` |
| RBAC | `Function` → `function` | `FUNCTION` (LONG) | `isSystem` non supprimable |
| | `UserFunction` → `user-function` | `USER_FUNCTION` (MEDIUM) | |
| | `Permission` → `permission` | `PERMISSION` (LONG) | invalidée à chaque modif de fonction |
| Académique | `AcademicYear` → `academic-year` | `ACADEMIC_YEAR` (LONG) | |
| | `Term` → `term` | `TERM` (LONG) | |
| | `Cycle` → `cycle` | `CYCLE` (LONG) | |
| | `GradeLevel` → `grade-level` | `GRADE_LEVEL` (LONG) | |
| | `Series` → `series` | `SERIES` (LONG) | |
| | `Classroom` → `classroom` | `CLASSROOM` (MEDIUM) | soft delete |
| | `Subject` → `subject` | `SUBJECT` (LONG) | |
| | `ClassSubject` → `class-subject` | `CLASS_SUBJECT` (MEDIUM) | coefficient + enseignant affecté |
| | `Room` → `room` | `ROOM` (LONG) | |
| | `CalendarEvent` → `calendar-event` | `CALENDAR_EVENT` (LONG) | |
| Personnes | `Teacher` → `teacher` | `TEACHER` (MEDIUM) | soft delete |
| | `TeacherSubject` → `teacher-subject` | `TEACHER_SUBJECT` (MEDIUM) | habilitations |
| | `Student` → `student` | `STUDENT` (MEDIUM) | soft delete, matricule |
| | `Guardian` → `guardian` | `GUARDIAN` (MEDIUM) | **global** (lié à User) |
| | `GuardianStudent` → `guardian-student` | `GUARDIAN_STUDENT` (MEDIUM) | scope via `student.schoolId` |
| | `Enrollment` → `enrollment` | `ENROLLMENT` (MEDIUM) | soft delete, historique |
| Présences | `TimetableSlot` → `timetable-slot` | `TIMETABLE_SLOT` (MEDIUM) | soft delete |
| | `Attendance` → `attendance` | `ATTENDANCE` (SHORT) | pas de remove, audit |
| Évaluation | `Evaluation` → `evaluation` | `EVALUATION` (MEDIUM) | soft delete, `isLocked` |
| | `Grade` → `grade` | `GRADE` (SHORT) | refus si évaluation verrouillée |
| Finance | `FeeStructure` → `fee-structure` | `FEE_STRUCTURE` (LONG) | soft delete |
| | `StudentFee` → `student-fee` | `STUDENT_FEE` (MEDIUM) | remise + raison |
| | `Payment` → `payment` | `PAYMENT` (SHORT) | jamais supprimé, `cancelPayment` |
| | `CashSession` → `cash-session` | `CASH_SESSION` (SHORT) | |
| | `ExpenseCategory` → `expense-category` | `EXPENSE_CATEGORY` (LONG) | soft delete |
| | `Expense` → `expense` | `EXPENSE` (MEDIUM) | soft delete, workflow `ExpenseStatus` |
| Communication | `Channel` → `channel` | `CHANNEL` (MEDIUM) | soft delete |
| | `ChannelMember` → `channel-member` | `CHANNEL_MEMBER` (MEDIUM) | scope via `channel.schoolId` |
| | `Message` → `message` | `MESSAGE` (SHORT) | scope via `channel.schoolId` |
| | `Notification` → `notification` | `NOTIFICATION` (SHORT) | `schoolId` nullable (notif globale) |
| | `Note` → `note` | `NOTE` (MEDIUM) | soft delete, propriétaire = auteur |
| | `UserDevice` / `UserSession` / `PushSubscription` | — | pas de cache serveur |

Modèles ajoutés plus tard : ajouter la ligne ici **et** dans `key.ts` / `graph.ts`.