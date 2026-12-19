import { deviceHeaders } from './device.ts'
import { httpFetch } from './http.ts'

type Result<T> = { data: T } | { error: string }
export type School = { id: string; name: string }

const json = { 'Content-Type': 'application/json' }

export type SignedInAccount = { token: string; userId: string }
export type SignIn = SignedInAccount & { mustChangePassword: boolean }
export type DesktopExchangeResult = SignedInAccount & { schoolId: string; schoolName: string }

/** Échange un code à usage unique issu du signup web (`epe-school://auth?code=...`) contre la session. */
export async function exchangeDesktopCode(hubUrl: string, code: string): Promise<Result<DesktopExchangeResult>> {
  try {
    const res = await httpFetch(`${hubUrl}/api/auth/desktop-exchange`, {
      method: 'POST',
      headers: json,
      body: JSON.stringify({ code }),
    })
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null
      return { error: body?.error ?? 'Lien de connexion expiré ou invalide' }
    }
    const data = (await res.json()) as DesktopExchangeResult
    if (!data?.token || !data?.userId || !data?.schoolId) {
      return { error: 'Réponse de connexion incomplète' }
    }
    return { data }
  } catch {
    return { error: 'Hôte injoignable' }
  }
}

/**
 * Connexion Better Auth : le jeton Bearer est renvoyé dans l'en-tête `set-auth-token`. L'appareil est annoncé
 * (en-têtes `x-device-*`) ; un refus de l'école (compte ou appareil bloqué) arrive en 403 avec son message.
 */
export async function signIn(hubUrl: string, email: string, password: string, app: string): Promise<Result<SignIn>> {
  try {
    const res = await httpFetch(`${hubUrl}/api/auth/sign-in/email`, {
      method: 'POST',
      headers: { ...json, ...deviceHeaders(app) },
      body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
    })
    if (res.status === 403) {
      const body = (await res.json().catch(() => null)) as { message?: string } | null
      return { error: body?.message ?? 'Connexion refusée par l’école' }
    }
    const token = res.headers.get('set-auth-token')
    if (!res.ok || !token) return { error: 'Email ou mot de passe incorrect' }
    const { user } = (await res.json()) as { user: { id: string; mustChangePassword?: boolean } }
    return { data: { token, userId: user.id, mustChangePassword: user.mustChangePassword === true } }
  } catch {
    return { error: 'Hôte injoignable' }
  }
}

/** Remplace le mot de passe provisoire ou fixé par l'école ; le serveur ferme les autres sessions du compte. */
export async function changePassword(
  hubUrl: string,
  token: string,
  currentPassword: string,
  newPassword: string,
): Promise<Result<true>> {
  try {
    const res = await httpFetch(`${hubUrl}/api/session/change-password`, {
      method: 'POST',
      headers: { ...json, Authorization: `Bearer ${token}` },
      body: JSON.stringify({ currentPassword, newPassword }),
    })
    if (res.ok) return { data: true }
    const body = (await res.json().catch(() => null)) as { error?: string } | null
    return { error: body?.error ?? 'Changement refusé' }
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
