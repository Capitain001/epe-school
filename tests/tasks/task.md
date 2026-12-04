Je comprends « cette piste » comme : `/dashboard` pour les trois parcours, les trois points « Fort » et la correction de sécurité. Je prépare les changements sur des copies de vos fichiers et je les vérifie.

Voici les changements, sans zip. Je les ai appliqués sur des copies de vos fichiers : le test de redirection passe et le typage aussi, avec des signatures simulées pour les modules non fournis. Rien n'a été exécuté dans votre application.

## 1. Nouveau : `src/client/auth/postAuthRedirect.ts`

```ts
export const POST_AUTH_PATH = '/dashboard'

/** N'accepte qu'un chemin interne ; les caractères de contrôle sont ignorés par les navigateurs. */
export function resolveSafeNextPath(value: string | null) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u001F\u007F]/.test(value)) {
    return POST_AUTH_PATH
  }
  return value
}

export function buildLoginUrl(nextPath: string) {
  return `/login?next=${encodeURIComponent(nextPath)}`
}
```

Test, à adapter à votre lanceur :

```ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { POST_AUTH_PATH, resolveSafeNextPath } from '../src/client/auth/postAuthRedirect.ts'

test('refuse toute destination externe', () => {
  for (const value of [null, '', 'https://x.com', '//x.com', '/\\x.com', '/\t/x.com', '/\n/x.com', '/\r/x.com']) {
    assert.equal(resolveSafeNextPath(value), POST_AUTH_PATH, JSON.stringify(value))
  }
})

test('conserve un chemin interne', () => {
  assert.equal(resolveSafeNextPath('/invitation/abc'), '/invitation/abc')
})
```

## 2. Nouveau : `src/services/school/actions/school.queries.ts`

```ts
'use server'
import { authAccess } from '@/services/auth'
import { getSchoolName } from '../database'

export async function getDashboardSchoolAction() {
  const auth = await authAccess()
  if (!auth.data) return { error: auth.error }
  const { schoolId, roles } = auth.data

  const schoolName = await getSchoolName(schoolId)
  if (!schoolName) return { error: 'École introuvable' }
  const canInviteMembers = roles.some((role) => role === 'ADMIN' || role === 'DIRECTOR')
  return { data: { schoolName, canInviteMembers } }
}
```

Exportez-la depuis `school/actions/index.ts` et `school/index.ts`. Elle suppose que `getSchoolName` existe dans `school/database`, comme dans ma version.

## 3. Nouveau : `src/app/dashboard/page.tsx`

```tsx
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { buildLoginUrl, POST_AUTH_PATH } from '@/client/auth/postAuthRedirect'
import { getDashboardSchoolAction } from '@/services/school'

async function DashboardContent() {
  const result = await getDashboardSchoolAction()
  if (!result.data) redirect(buildLoginUrl(POST_AUTH_PATH))
  const { schoolName, canInviteMembers } = result.data

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{schoolName}</h1>
      {canInviteMembers && (
        <Link href="/members/invite" className="mt-4 inline-block text-sm underline underline-offset-4">
          Inviter votre équipe
        </Link>
      )}
    </>
  )
}

export default function DashboardPage() {
  return (
    <main className="mx-auto min-h-svh w-full max-w-3xl px-6 py-10">
      <Suspense fallback={<p>Chargement…</p>}>
        <DashboardContent />
      </Suspense>
    </main>
  )
}
```

Si `/members/invite` n'existe pas chez vous, retirez le lien.

## 4. `register/page.tsx`

```tsx
import { POST_AUTH_PATH } from '@/client/auth/postAuthRedirect'

// à la fin de onSubmit, à la place de router.replace('/')
router.replace(POST_AUTH_PATH)
```

## 5. `login/page.tsx`

Supprimez `safeNextPath`, puis :

```tsx
import { POST_AUTH_PATH, resolveSafeNextPath } from '@/client/auth/postAuthRedirect'

const next = resolveSafeNextPath(useSearchParams().get('next'))

// remplace le bloc « aucune école »
if (availableSchools.length === 0) {
  if (next === POST_AUTH_PATH) {
    setError('Aucune école n’est rattachée à ce compte.')
    setPending(false)
    return
  }
  router.replace(next)
  return
}
```

## 6. `invitation/[token]/page.tsx`

```tsx
import { buildLoginUrl, POST_AUTH_PATH } from '@/client/auth/postAuthRedirect'

const loginUrl = buildLoginUrl(`/invitation/${token}`)

// dans accept : remplace le bloc if (!signedIn) { … }
if (account) {
  const isSignedIn = await signInCreatedAccount(account.password)
  if (!isSignedIn) {
    router.replace(buildLoginUrl(POST_AUTH_PATH))
    return
  }
}
// et à la fin de accept
router.replace(POST_AUTH_PATH)

// nouvelle fonction
async function signInCreatedAccount(password: string) {
  try {
    const { error: signInError } = await authClient.signIn.email({ email: invitation!.email, password })
    return !signInError
  } catch (cause) {
    console.error('Automatic sign-in failed after invitation', cause)
    return false
  }
}

// remplace signOutAndLogin : on reste sur l'invitation
async function signOutCurrentAccount() {
  setError(null)
  const result = await authClient.signOut()
  if (result.error) setError('Impossible de changer de compte pour le moment.')
}
```

Dans le bloc « Connecté avec… » :

```tsx
<FormError message={error} />
<button onClick={() => void signOutCurrentAccount()} className={outlineButtonClass}>Changer de compte</button>
```

## À tester dans l'application
- Inscription, puis arrivée sur `/dashboard`.
- Invitation avec un nouveau compte, sans ressaisie du mot de passe.
- Invitation ouverte avec un autre compte connecté.
- `/dashboard` sans être connecté.

Il reste hors de ce changement la **reprise après échec à l'inscription** : si la connexion ou l'activation échoue, renvoyer le formulaire relance la création. Je peux le traiter ensuite.