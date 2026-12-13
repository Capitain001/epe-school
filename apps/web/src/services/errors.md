# Erreurs connues — src/services/

## E001 — "use cache" inline dans un Client Component

### Symptôme

```
Build Error
It is not allowed to define inline "use cache" annotated functions in Client Components.
./src/services/<service>/database/<service>.queries.ts (N:3)
```

Import trace :
```
Client Component Browser:
  ./src/services/<service>/database/<service>.queries.ts
  ./src/services/<service>/actions/<service>.queries.ts   ← pas de directive
  ./src/services/<service>/actions/index.ts
  ./src/app/[slug]/<profil>/<page>.tsx [Client Component]
```

### Cause

Le fichier `actions/<service>.queries.ts` n'a **pas de directive `"use server"`**.
Next.js le bundle dans le client component → la directive `"use cache"` inline
de `database/<service>.queries.ts` est évaluée dans le bundle navigateur → erreur.

La chaîne : `"use client"` component → barrel `actions/index.ts` → `actions/queries.ts`
(aucune directive) → `database/queries.ts` (`"use cache"` inline) → **BUILD ERROR**.

### Fix

Ajouter `"use server"` au fichier `actions/<service>.queries.ts` **avec des auth guards**.
Un fichier `"use server"` crée une frontière serveur — Next.js n'en bundle jamais
le contenu dans le client. Les fonctions deviennent des server actions RPC.

**Patron correct** (voir `attendance/actions/attendance.queries.ts` ou `student/actions/student.queries.ts`) :

```ts
"use server";
import { ERRORS } from "@/config";
import { getUserInfo } from "@/services/user/userInfo";
import { getSchoolRef } from "@/services/school/utils";
import { getFoo } from "../database/<service>.queries";

async function resolveSchool() {
  const user = await getUserInfo();
  // `!user?.id` ne suffit pas — TS ne narrow pas user.id en string après le throw.
  // Il faut deux checks séparés pour que l'inférence fonctionne.
  if (!user || !user.id) throw new Error(ERRORS.AUTH.UNAUTHORIZED);
  const school = getSchoolRef(user, { id: user.school?.id });
  if (!school || !school.id) throw new Error(ERRORS.AUTH.FORBIDDEN);
  return {
    user: { ...user, id: user.id },     // id: string (pas string | undefined)
    school: { ...school, id: school.id }, // id: string
  };
}

export async function getFooAction(input: { ... }) {
  const { school } = await resolveSchool();
  return getFoo(school.id, ...);
}
```

### Pourquoi pas juste commenter `database/` dans le barrel ?

Dans le projet référent (`attendancy-sys`), le correctif était de ne pas
re-exporter `database/` depuis le barrel service. Dans ce projet, `database/`
n'est pas dans le barrel — mais `actions/queries.ts` (sans directive) crée
le même problème : il n'est pas isolé du bundle client.

### Services corrigés

| Service | Date | Fichier |
|---------|------|---------|
| attendance | 2026-07-14 | `attendance/actions/attendance.queries.ts` |
| student | 2026-07-15 | `student/actions/student.queries.ts` |

### Règle préventive

Tout fichier dans `actions/` qui importe depuis `database/` **doit** avoir
`"use server"` en première ligne. Sans ça, Next.js ne peut pas garantir
l'isolation serveur. Vérifier au moment de créer un nouveau `actions/queries.ts`.
