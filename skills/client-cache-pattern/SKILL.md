# Skill : client-cache-pattern

Invoquer **avant** d'écrire ou modifier :
- un hook TanStack Query (`useQuery` / `useMutation`)
- un `prefetchQuery` dans une page RSC
- la config `src/config/client-cache.ts`
- une action de lecture `"use server"` consommée côté client

---

## Règle fondamentale : pas de `schoolId` dans les clés TanStack Query

L'utilisateur est toujours dans **une seule école** au cours de sa session.
Il n'y a jamais deux écoles différentes chargées simultanément sur la même page.
Mettre `schoolId` dans les clés de cache est donc **redondant et trompeur** — ça suggère un multi-scope qui n'existe pas.

```ts
// ❌ anti-pattern
DAILY_ABSENCES: (schoolId: string, date: string) =>
  ["attendance", "daily-absences", schoolId, date] as const,

// ✓ correct
DAILY_ABSENCES: (date: string) =>
  ["attendance", "daily-absences", date] as const,
```

---

## Règle : `schoolId` résolu dans l'action, jamais en input

Les actions `"use server"` résolvent l'école depuis la session.
Les pages et hooks ne transmettent **jamais** `schoolId` comme paramètre d'une action.

```ts
// ❌ anti-pattern — force la chaîne appelante à connaître schoolId
export async function getDailyAbsencesAction(input: { schoolId: string; date: string }) { ... }

// ✓ correct — résolution interne
export async function getDailyAbsencesAction(input: { date: string }) {
  const user = await getUserInfo();
  if (!user?.id) throw new Error(ERRORS.AUTH.UNAUTHORIZED);
  const school = getSchoolRef(user, { id: user.school?.id });
  if (!school?.id) throw new Error(ERRORS.AUTH.FORBIDDEN);
  return getDailyAbsences(school.id, input.date);
}
```

Pour factoriser la garde quand plusieurs actions partagent le même service :

```ts
async function resolveSchool() {
  const user = await getUserInfo();
  if (!user?.id) throw new Error(ERRORS.AUTH.UNAUTHORIZED);
  const school = getSchoolRef(user, { id: user.school?.id });
  // Deux checks séparés pour que TS infère `id: string` (pas `string | undefined`)
  if (!school || !school.id) throw new Error(ERRORS.AUTH.FORBIDDEN);
  return { ...school, id: school.id };
}
```

---

## Structure de `client-cache.ts`

```ts
export const CACHE_KEYS = {
  ATTENDANCE: {
    DAILY_ABSENCES: (date: string) =>
      ["attendance", "daily-absences", date] as const,
  },
  SESSIONS: {
    ACTIVE: ["sessions", "active"] as const,  // statique = pas de fn
  },
  ROOMS: {
    ALL: ["rooms"] as const,
  },
} as const;

export const CACHE_TIME = {
  VERY_SHORT: 15 * 1000,
  SHORT: 60 * 1000,
  MEDIUM: 5 * 60 * 1000,
  LONG: 30 * 60 * 1000,
} as const;

export const QUERY_PRESETS = {
  LIVE:      { staleTime: CACHE_TIME.VERY_SHORT, refetchInterval: CACHE_TIME.VERY_SHORT },
  DYNAMIC:   { staleTime: CACHE_TIME.SHORT },
  DASHBOARD: { staleTime: CACHE_TIME.MEDIUM },
  STATIC:    { staleTime: CACHE_TIME.LONG },
} as const;
```

Paramètres des clés : **seulement ce qui change la donnée** (date, slotId, enrollmentId, etc.).
Jamais `schoolId`, jamais `orgId`.

---

## Pattern hook TanStack Query

```ts
"use client";
import { useQuery } from "@tanstack/react-query";
import { CACHE_KEYS, QUERY_PRESETS } from "@/config/client-cache";
import { getDailyAbsencesAction } from "@/services/attendance";

export function useAttendanceAbsences({ date }: { date: string }) {
  return useQuery({
    queryKey: CACHE_KEYS.ATTENDANCE.DAILY_ABSENCES(date),
    queryFn: () => getDailyAbsencesAction({ date }),
    ...QUERY_PRESETS.DYNAMIC,
  });
}
```

---

## Pattern prefetchQuery (RSC)

```ts
// page RSC — prefetch pour HydrationBoundary
const qc = getQueryClient();
await qc.prefetchQuery({
  queryKey: CACHE_KEYS.ATTENDANCE.DAILY_ABSENCES(date),
  queryFn: () => getDailyAbsencesAction({ date }),
});
```

La clé du prefetch **doit être identique** à celle du hook client (même structure, mêmes paramètres).

---

## Checklist avant un nouveau hook ou action de lecture

- [ ] La clé de cache ne contient pas `schoolId`
- [ ] L'action ne prend pas `schoolId` en input
- [ ] L'action résout `schoolId` via `getSchoolRef(user, { id: user.school?.id })`
- [ ] Le hook utilise `CACHE_KEYS.<DOMAINE>.<VARIANTE>(params)` depuis `@/config/client-cache`
- [ ] Le preset (`LIVE` / `DYNAMIC` / `DASHBOARD` / `STATIC`) correspond à la nature de la donnée
- [ ] Si prefetch RSC : clé identique à celle du hook client
