# SERVICE_CONTEXT.md

Règle de **réflexion** avant d'écrire une query, une mutation ou une fonction de
service dans `src/services/*`. Adapté d'attendancy-sys (référence technique).

> Ce document ne décrit pas un gabarit à copier. Il décrit **comment penser**.
> Structure des fichiers : voir la section « Pattern services » d'AGENTS.md.

---

## 1. Chaque modèle a un seul domaine propriétaire

| Modèle | Domaine |
|--------|---------|
| `User` (+ session metadata) | User (`user`) |
| `Organization`, `School`, `UserSchool` | School (`school`) |
| `billing.Plan`, `billing.Subscription` | Billing (`billing`) |
| `AcademicYear` | Academic year (`academic-year`) |
| `Term` | Term (`term`) |
| `Cycle` | Cycle (`cycle`) |
| `GradeLevel` | Grade level (`grade-level`) |
| `Series` | Series (`series`) |
| `Subject` | Subject (`subject`) |
| `Room` | Room (`room`) |
| `Classroom` | Classroom (`classroom`) |
| `ClassSubject` | Class subject (`class-subject`) |
| `Student`, `Enrollment`, `Guardian`, `GuardianStudent` | Student (`student`) |
| `Invitation` | Invitation (`invitation`) |
| `Teacher`, `TeacherSubject` | Teacher (`teacher`) — profil créé par la tx d'acceptation d'invitation ou par `modules/teacher/manageTeacher` (création directe depuis l'école) |
| `UserSession` | UserSession (`user-session`) — écrit par le hook Better Auth `session.create.after` |
| `UserDevice` | UserDevice (`user-device`) — créé/mis à jour à chaque connexion |
| `TimetableSlot` | TimetableSlot (`timetable-slot`) — chevauchements classe/enseignant/salle contrôlés dans la transaction d'écriture (aucune contrainte SQL) |
| `Attendance` | Attendance (`attendance`) |
| `Evaluation`, `Grade` | Evaluation (`evaluation`) |
| `FeeStructure`, `StudentFee`, `Payment`, `CashSession`, `ExpenseCategory`, `Expense` | Finance (`finance`) |
| `AuditLog` | Audit (`audit`) |
| `Document` | (futur service `document`) |

La couche Prisma d'un modèle vit dans son domaine propriétaire — **une seule
source de vérité, un seul cache, un seul point d'évolution**.

Un service qui *consomme* une donnée ne devient pas propriétaire : il ne refait
pas un `prisma.x.findMany()` sur un modèle d'un autre domaine. Il appelle la
query/action déjà exposée par l'owner.

```ts
// ❌ depuis le service student
await prisma.classroom.findMany(...)

// ✅
const classrooms = await getClassrooms(schoolId, yearId); // owner academic
```

---

## 2. Avant de créer une fonction, trois questions

1. **La donnée existe-t-elle déjà ailleurs ?** → identifier le modèle, son owner,
   et la query équivalente. Si elle existe, on la réutilise.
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
export const getSchoolClassrooms = (schoolId, yearId) => getClassrooms(schoolId, yearId);

// ✅ la page RSC compose elle-même les owners
const user = await getUserInfo();                       // session, une fois
const school = getSchoolRef(user, { slug });            // appartenance
const year = await getCurrentAcademicYear(school.id);   // owner academic
const [classrooms, students] = await Promise.all([
  getClassrooms(school.id, year.id),                    // owner academic
  getStudents(school.id),                               // owner student
]);
```

---

## 4. Fonctions pures : le parent fournit les props

Une fonction ne résout pas ce dont elle a besoin tant qu'elle peut le **recevoir**.

- **Un seul point de résolution** par donnée. `getUserInfo()` résout la session
  une fois ; tout le reste reçoit `schoolId`/ids en props.
- **Distinguer contexte auth et donnée métier.** `getUserInfo` + garde
  (`getSchoolRef`/`isSchoolAdmin`) = frontière auth, dans l'**action**.
  `schoolId`, `academicYearId`, `classroomId` = donnée métier → fournis par
  l'appelant (page, action). Les queries/mutations ne font JAMAIS d'auth.
- Une fonction pure est testable, cacheable au bon niveau, et ne masque pas de
  duplication.

---

## 5. Anti-pattern : résolution cachée dans une action

Une action ne résout jamais son propre contexte métier en interne.

```ts
// ❌ l'action re-résout l'année courante que la page avait déjà
async function createClassroomAction(input) {
  const year = await getCurrentAcademicYear(input.schoolId); // résolution cachée
  ...
}

// ✅ la page résout une fois, l'action reçoit academicYearId en input
```

Règle : session/rôle = contexte auth → dans l'action. Ids métier résolus =
props de l'appelant. Ne jamais mélanger les deux dans la même résolution interne.

---

## 6. Cache

- Lectures cachées : `"use cache"` + `cacheTag(CACHE.X(schoolId))` +
  `cacheLife(CACHE.X.life)` — tags UNIQUEMENT depuis le registre
  `@/config/cache`, jamais de chaîne libre.
- Invalidation : `invalidateEvent("X_CREATED", schoolId)` dans la **mutation**
  (jamais dans l'action) ; le graphe événement→tags vit dans le `cache.ts` du
  service owner (`as const`, sans Prisma).
- Le cache suit l'owner : en composant l'owner, on hérite de SON cache — on
  n'empile pas une seconde couche sur la même donnée.
- ⚠️ Une query `"use cache"` n'est pas invocable hors runtime Next (scripts
  bun) : les scripts assertent en Prisma direct.
- ⚠️ Jamais `"use cache"` autour d'un composant lisant `cookies()`/`headers()`
  — extraire en amont, passer en props.

## 7. Erreurs

- Mapping des erreurs Prisma : **dans les mutations** via `tryConstraint`
  (`@/utils/server`) — `CONSTRAINT_ERROR` de `@/config` porte les messages.
- Les actions : try/catch global, `throw new Error(ERRORS.…)`, retour
  `{ data }` / `{ error: message }`. **Jamais** de code Prisma (P2002…) dans
  une action.
- Pas d'annotation `Promise<ApiResponse<…>>` sur les actions — l'inférence
  donne le type exact (réservé aux cas exceptionnels).

---

## 8. Isolation des données : Le frontend appelle `actions/` et non `database/`

### Exemple d'import

```ts
// ❌ INTERDIT — Le frontend importe une requête de base de données directement
import { getDailyAbsences } from "@/services/attendance/database/attendance.queries";

// ✅ CORRECT — Le frontend passe toujours par une action (sécurisée et auditée)
import { getDailyAbsencesAction } from "@/services/attendance/actions";
```
---

## 9. Checklist mentale

- [ ] Quel domaine possède ce modèle ? Sa query existe-t-elle déjà ?
- [ ] Ma fonction transforme/fusionne/filtre — ou n'est-ce qu'un wrapper ?
- [ ] L'appelant peut-il fournir les ids/données plutôt que moi les résoudre ?
- [ ] Est-ce du contexte auth (session) ou de la donnée métier (props appelant) ?
- [ ] Tout `where` est-il scopé `schoolId` ?
- [ ] Les écritures Prisma sont-elles wrappées `tryConstraint` ?
- [ ] attendancy-sys a-t-il déjà résolu ce problème ?
      → [docs/reference/2026-07-13-reference-technique-attendancy.md](../../docs/reference/2026-07-13-reference-technique-attendancy.md)
