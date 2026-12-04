import type { ApiFetch } from './createApiFetch'

export function readApiErrorMessage(body: unknown) {
  const { error, message } = (body ?? {}) as { error?: string; message?: string }
  return error ?? message ?? 'Une erreur est survenue'
}

async function requestJson<T>(apiFetch: ApiFetch, path: string, body?: unknown) {
  const response = await apiFetch(path, body === undefined ? undefined : { method: 'POST', body: JSON.stringify(body) })
  const json = await response.json().catch(() => null)
  if (!response.ok) throw new Error(readApiErrorMessage(json))
  return { json: json as T, response }
}

/** token : à stocker sur mobile ; le web utilise le cookie posé par le serveur. */
export async function signInWithEmail(apiFetch: ApiFetch, credentials: { email: string; password: string }) {
  const { response } = await requestJson(apiFetch, '/api/auth/sign-in/email', credentials)
  return { token: response.headers.get('set-auth-token') }
}

export async function signOutCurrentSession(apiFetch: ApiFetch) {
  await requestJson(apiFetch, '/api/auth/sign-out', {})
}

export type SchoolMembership = { role: string; school: { id: string; name: string } }

/** Une ligne par rôle côté API : une seule entrée par école à l'écran. */
export function getUniqueSchools(memberships: SchoolMembership[]) {
  return [...new Map(memberships.map((m) => [m.school.id, m.school])).values()]
}

export async function getMySchools(apiFetch: ApiFetch) {
  const { json } = await requestJson<{ schools: SchoolMembership[] }>(apiFetch, '/api/session/active-school')
  return getUniqueSchools(json.schools)
}

export async function selectActiveSchool(apiFetch: ApiFetch, schoolId: string) {
  await requestJson(apiFetch, '/api/session/active-school', { schoolId })
}

export type RegisterSchoolForm = {
  account: { email: string; password: string; firstName: string; lastName: string }
  school: { name: string; type: string; country: string }
}

export async function registerSchool(apiFetch: ApiFetch, form: RegisterSchoolForm) {
  const { json } = await requestJson<{ schoolId: string }>(apiFetch, '/api/register', form)
  return json
}

export type InvitationPreview = { email: string; role: string; schoolName: string }

export async function getInvitationPreview(apiFetch: ApiFetch, token: string) {
  const { json } = await requestJson<InvitationPreview>(apiFetch, `/api/invitations/${encodeURIComponent(token)}`)
  return json
}

export async function acceptInvitation(
  apiFetch: ApiFetch,
  token: string,
  account: { firstName?: string; lastName?: string; password?: string },
) {
  const { json } = await requestJson<{ schoolId: string }>(
    apiFetch, `/api/invitations/${encodeURIComponent(token)}/accept`, account,
  )
  return json
}

export async function createInvitationLink(apiFetch: ApiFetch, input: { email: string; role: string }) {
  const { json } = await requestJson<{ url: string }>(apiFetch, '/api/invitations', input)
  return json
}
