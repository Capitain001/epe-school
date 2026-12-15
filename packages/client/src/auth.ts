import { httpFetch } from './http.ts'

type Result<T> = { data: T } | { error: string }
export type School = { id: string; name: string }

const json = { 'Content-Type': 'application/json' }

export type SignedInAccount = { token: string; userId: string }

/** Connexion Better Auth : le jeton Bearer est renvoyé dans l'en-tête `set-auth-token`. */
export async function signIn(hubUrl: string, email: string, password: string): Promise<Result<SignedInAccount>> {
  try {
    const res = await httpFetch(`${hubUrl}/api/auth/sign-in/email`, {
      method: 'POST',
      headers: json,
      body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
    })
    const token = res.headers.get('set-auth-token')
    if (!res.ok || !token) return { error: 'Email ou mot de passe incorrect' }
    const { user } = (await res.json()) as { user: { id: string } }
    return { data: { token, userId: user.id } }
  } catch {
    return { error: 'Hôte injoignable' }
  }
}

export async function getSchools(hubUrl: string, token: string): Promise<Result<School[]>> {
  try {
    const res = await httpFetch(`${hubUrl}/api/session/active-school`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!res.ok) return { error: 'Session expirée' }
    const body = (await res.json()) as { schools: { school: School }[] }
    return { data: [...new Map(body.schools.map(({ school }) => [school.id, school])).values()] }
  } catch {
    return { error: 'Hôte injoignable' }
  }
}

export async function setActiveSchool(hubUrl: string, token: string, schoolId: string): Promise<Result<true>> {
  try {
    const res = await httpFetch(`${hubUrl}/api/session/active-school`, {
      method: 'POST',
      headers: { ...json, Authorization: `Bearer ${token}` },
      body: JSON.stringify({ schoolId }),
    })
    return res.ok ? { data: true } : { error: 'Accès refusé' }
  } catch {
    return { error: 'Hôte injoignable' }
  }
}
