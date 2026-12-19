# SERVICE_CONTEXT.md

Règle de **réflexion** avant d'écrire une query, une mutation ou une fonction de
service dans `src/services/*`. Adapté d'attendancy-sys (référence technique).

> Ce document ne décrit pas un gabarit à copier. Il décrit **comment penser**,
> et il porte le **catalogue** : qui possède quel modèle.
> Structure des fichiers et conventions de code : voir le skill `service-module-pattern`.

---

## 1. Chaque modèle a un seul domaine propriétaire

**1 modèle Prisma = 1 service.** Pas de service qui regroupe plusieurs modèles :
un flux qui touche plusieurs modèles est une orchestration (voir §3), pas un
service fourre-tout.

Le tenant est l'école (`School`) : tout est scopé par `schoolId`, sauf les
modèles marqués **global**.

### Catalogue

| Modèle | Service | Note |
|--------|---------|------|
| **Tenant** | | |
| `Organization` | `organization` | simple regroupement de gouvernance, jamais un scope de données |
| `School` | `school` | soft delete |
| `UserSchool` | `user-school` | rôle + statut ; coupe l'accès à UNE école |
| `User` | `user` | **global** (la personne) : scoper via `UserSchool` |
| `SchoolUsage` | `school-usage` | compteurs 1-1 avec `School` |
| `billing.Plan` | `plan` | schéma `billing`, **global** |
| `billing.Subscription` | `subscription` | schéma `billing`, ancré sur `School` |
| `Invitation` | `invitation` | token généré par l'app |
| `ApprovalRequest` | `approval-request` | polymorphe : `resourceId ∈ schoolId` vérifié avant écriture |
| `Document` | `document` | polymorphe, soft delete |
| `AuditLog` | `audit-log` | immuable, écriture seule via `logAuditAsync` |
| **Accès (RBAC)** | | |
| `Function` | `function` | `isSystem` non supprimable |
| `UserFunction` | `user-function` | |
| `Permission` | `permission` | invalidée à chaque modification de fonction |
| **Académique** | | |
| `AcademicYear` | `academic-year` | |
| `Term` | `term` | |
| `Cycle` | `cycle` | |
| `GradeLevel` | `grade-level` | |
| `Series` | `series` | |
| `Program` | `program` | GradeLevel × Series optionnelle |
| `ProgramSubject` | `program-subject` | coefficient, heures/semaine, optionnelle ou non |
| `Subject` | `subject` | |
| `Classroom` | `classroom` | soft delete |
| `ClassSubject` | `class-subject` | instance par classe (enseignant affecté), copie du programme à la création de la classe |
| `Room` | `room` | |
| `CalendarEvent` | `calendar-event` | |
| **Personnes** | | |
| `Teacher` | `teacher` | profil créé par la tx d'acceptation d'invitation ou par `modules/teacher/manageTeacher` (création directe depuis l'école) ; soft delete |
| `TeacherSubject` | `teacher-subject` | habilitations |
| `Student` | `student` | soft delete, `matricule` |
| `StudentInfo` | `student-info` | 1-1 avec `Student` : provenance, infos médicales (JSON) |
| `Guardian` | `guardian` | **global** (lié à `User`) |
| `GuardianStudent` | `guardian-student` | scope via `student.schoolId` |
| `Enrollment` | `enrollment` | soft delete, historique |
| `Contact` | `contact` | coordonnées d'une personne, scopées par école (unique `userId` + `schoolId`) |
| `SuperAdmin` | `super-admin` | un `User` sans `UserSchool` |
| **Présences** | | |
| `TimetableSlot` | `timetable-slot` | chevauchements classe/enseignant/salle contrôlés dans la transaction d'écriture (aucune contrainte SQL) ; soft delete |
| `Attendance` | `attendance` | pas de `remove*`, correction = update + audit |
| **Évaluation** | | |
| `Evaluation` | `evaluation` | soft delete, `isLocked` |
| `Grade` | `grade` | refus si évaluation verrouillée |
| **Finance** | | |
| `FeeStructure` | `fee-structure` | soft delete |
| `StudentFee` | `student-fee` | remise + raison |
| `Payment` | `payment` | jamais supprimé, `cancelPayment` |
| `CashSession` | `cash-session` | |
| `ExpenseCategory` | `expense-category` | soft delete |
| `Expense` | `expense` | soft delete, workflow `ExpenseStatus` |
| **Communication** | | |
| `Channel` | `channel` | soft delete |
| `ChannelMember` | `channel-member` | scope via `channel.schoolId` |
| `Message` | `message` | scope via `channel.schoolId` |
| `Notification` | `notification` | `schoolId` nullable (notification globale) |
| `Note` | `note` | soft delete, propriétaire = auteur |
| `Share` | `share` | polymorphe |
| `Comment` | `comment` | polymorphe |
| **Import** | | |
| `ImportBatch` | `import-batch` | lot d'import, créé par un `User` |
| `ImportRow` | `import-row` | lignes d'un lot |
| **Appareils et sessions** | | |
| `UserSession` | `user-session` | écrit par le hook Better Auth `session.create.after` |
| `UserDevice` | `user-device` | créé/mis à jour à chaque connexion |
| `PushSubscription` | `push-subscription` | |

**Hors catalogue :** `AuthUser` (schéma `auth`, géré par Better Auth) n'a pas de
service métier ; l'app n'y touche que via le service d'infrastructure `auth`.

Modèle ajouté au schéma → ajouter sa ligne ici. Les clés et durées de cache
vivent dans `src/cache/server/key.ts`, pas dans ce document.

### Règle d'usage

La couche Prisma d'un modèle vit dans son domaine propriétaire — **une seule
source de vérité, un seul cache, un seul point d'évolution**.

Un service qui *consomme* une donnée ne devient pas propriétaire : il ne refait
pas un `prisma.x.findMany()` sur un modèle d'un autre domaine. Il appelle la
query déjà exposée par l'owner, via son `server.ts`.

```ts
// ❌ depuis le service student
await prisma.classroom.findMany(...)

// ✅ depuis un autre service : le server.ts de l'owner (jamais database/ en chemin profond)
import { getClassrooms } from '@/services/classroom/server'
const classrooms = await getClassrooms(schoolId, academicYearId) // owner classroom
```

---

## 2. Avant de créer une fonction, trois questions

1. **La donnée existe-t-elle déjà ailleurs ?** → identifier le modèle, son owner
   (catalogue §1), et la query équivalente. Si elle existe, on la réutilise.
2. **Ma fonction change-t-elle ou combine-t-elle la donnée ?** → sinon, elle ne
   doit pas exister (voir §3).
3. **Qui peut fournir les données dont ma fonction a besoin ?** → l'appelant, le
   plus souvent. On ne résout pas une donnée en interne si le parent l'a déjà
   (voir §4).

---

## 3. Composer ≠ wrapper

Une fonction de composition est justifiée seulement si elle :

- **adapte** la donnée à un besoin métier ;
- **fusionne** plusieurs domaines (ex. dashboard = effectifs + classes + année) ;
- porte une **logique** propre au contexte.

Sinon — si elle ne fait que résoudre un id puis déléguer à l'owner **sans rien
changer au retour** — elle n'existe pas. L'appelant appelle l'owner directement.

```ts
// ❌ wrapper sans valeur
export const getSchoolClassrooms = (schoolId, academicYearId) => getClassrooms(schoolId, academicYearId)

// ✅ la page RSC compose elle-même les actions des owners
//    (chaque action porte son auth + son schoolId, la page ne touche jamais database/)
const year = await getCurrentAcademicYearAction()          // owner academic-year
const [classrooms, students] = await Promise.all([
  getClassroomsAction(year.data.id),                       // owner classroom
  getStudentsAction(),                                     // owner student
])
```

Quand un flux écrit dans plusieurs modèles (inscription, encaissement, clôture
de caisse), la **transaction vit dans l'orchestrateur** : il appelle les
services propriétaires via leur `server.ts` (fonctions prenant `tx`) et
déclenche `invalidateEvent` après le commit.

---

## 4. Fonctions pures : le parent fournit les props

Une fonction ne résout pas ce dont elle a besoin tant qu'elle peut le **recevoir**.

- **Un seul point de résolution** par donnée. `authAccess` (dans l'action)
  résout session + `schoolId` une fois ; tout le reste reçoit les ids métier en
  paramètres.
- **Distinguer contexte auth et donnée métier.** `authAccess` = frontière auth,
  dans l'**action**. `schoolId` (issu de la session), `academicYearId`,
  `classroomId` = donnée métier → fournie par l'appelant. Les queries et
  mutations de `database/` ne font JAMAIS d'auth : `schoolId` y est un paramètre.
- Une fonction pure est testable, cacheable au bon niveau, et ne masque pas de
  duplication.

---

## 5. Anti-pattern : résolution cachée dans une action

Une action ne résout jamais son propre contexte métier en interne.

```ts
// ❌ l'action re-résout l'année courante que la page avait déjà
async function createClassroomAction(input) {
  const year = await getCurrentAcademicYear(schoolId) // résolution cachée
  ...
}

// ✅ la page résout une fois, l'action reçoit academicYearId en input (validé)
//    schoolId, lui, vient toujours de la session — jamais de l'input
```

Règle : session/rôle = contexte auth → dans l'action. Ids métier résolus =
props de l'appelant. Ne jamais mélanger les deux dans la même résolution interne.

---

## 6. Cache

- Lectures cachées : `"use cache"` + `cacheTag(CACHE.X(schoolId))` +
  `cacheLife(CACHE.X.life)` — `cacheTag`/`cacheLife` viennent de `next/cache`,
  les tags **uniquement** du registre `@/cache/server/key`, jamais de chaîne libre.
- Invalidation : `invalidateEvent("X_CREATED", schoolId)` (de
  `@/cache/server/graph`) dans la **mutation** (jamais dans l'action) ; le
  graphe événement→tags vit dans le `cache.ts` du service owner (`as const`,
  sans Prisma).
- Le cache suit l'owner : en composant l'owner, on hérite de SON cache — on
  n'empile pas une seconde couche sur la même donnée.
- ⚠️ Une query `"use cache"` n'est pas invocable hors runtime Next (scripts
  bun) : les scripts assertent en Prisma direct.
- ⚠️ Jamais `"use cache"` autour d'un composant lisant `cookies()`/`headers()`
  — extraire en amont, passer en props.

## 7. Erreurs

- Mapping des erreurs Prisma : **dans les mutations** via `tryConstraint`
  (`@/utils/server/prisma`) — `CONSTRAINT_ERROR` de `@/config` porte les messages.
- Les actions : try/catch global, `throw new Error(ERRORS.…)`, retour
  `{ data }` / `{ error: message }`. **Jamais** de code Prisma (P2002…) dans
  une action.
- Pas d'annotation `Promise<ApiResponse<…>>` sur les actions — l'inférence
  donne le type exact (réservé aux cas exceptionnels).

---

## 8. Isolation des données : le frontend appelle `actions/`, jamais `database/`

### Exemples d'import

```ts
// ❌ INTERDIT — Le frontend importe une requête de base de données directement
import { getDailyAbsences } from "@/services/attendance/database/attendance.queries";

// ✅ CORRECT — Le frontend passe toujours par une action (sécurisée et auditée),
//    via le barrel public du service
import { getDailyAbsencesAction } from "@/services/attendance";

// ✅ CORRECT — Un autre service ou module serveur passe par le server.ts de l'owner
import { getClassrooms } from "@/services/classroom/server";
```

---

## 9. Checklist mentale

- [ ] Quel domaine possède ce modèle (catalogue §1) ? Sa query existe-t-elle déjà ?
- [ ] Ma fonction transforme/fusionne/filtre — ou n'est-ce qu'un wrapper ?
- [ ] L'appelant peut-il fournir les ids/données plutôt que moi les résoudre ?
- [ ] Est-ce du contexte auth (session) ou de la donnée métier (props appelant) ?
- [ ] Tout `where` est-il scopé `schoolId` ?
- [ ] Les écritures Prisma sont-elles wrappées `tryConstraint` ?
- [ ] attendancy-sys a-t-il déjà résolu ce problème ?
      → [docs/reference/2026-07-13-reference-technique-attendancy.md](../../docs/reference/2026-07-13-reference-technique-attendancy.md)