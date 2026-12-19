export type ApiResult<T> = { data: T } | { error: string }

async function call<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const headers = new Headers(init?.headers)
    if (init?.body && !headers.has('content-type')) {
      headers.set('content-type', 'application/json')
    }

    const response = await fetch(path, { ...init, headers })
    let body: unknown
    try {
      body = await response.json()
    } catch {
      body = null
    }

    if (!response.ok) {
      const errorBody = body as { error?: string; message?: string } | null
      return {
        error:
          errorBody?.error ??
          errorBody?.message ??
          `Le serveur n’a pas pu traiter la demande (HTTP ${response.status}).`,
      }
    }
    return { data: body as T }
  } catch {
    return { error: 'Connexion impossible' }
  }
}

const post = <T>(path: string, payload?: unknown) =>
  call<T>(path, { method: 'POST', body: payload === undefined ? undefined : JSON.stringify(payload) })

export type PlanCode = 'STARTER' | 'STANDARD' | 'PREMIUM'
export type PlanSummary = {
  code: PlanCode
  name: string
  priceMonthly: number
  features: { maxStudents?: number | null; modules?: string[] } | null
}
export type AccountInput = { email: string; password: string; firstName: string; lastName: string }
export type SchoolInput = {
  name: string
  type: 'PUBLIC' | 'PRIVE' | 'CONFESSIONNEL'
  country: string
  planCode?: PlanCode
}
export type InvitableRole = 'ADMIN' | 'DIRECTOR' | 'PERSONNEL' | 'TEACHER'

export type InvitationPreview = {
  email: string
  role: InvitableRole
  schoolName: string
  expiresAt: string | null
  hasAccount: boolean
}

export type ActiveSchool = { id: string; name: string }
export type ActiveSchoolsResponse = { schools: { school: ActiveSchool }[] }

export const getPlansRequest = () => call<{ plans: PlanSummary[] }>('/api/plans')

export const registerRequest = (account: AccountInput, school: SchoolInput) =>
  post<{ schoolId: string }>('/api/register', { account, school })

export const createDesktopHandoffRequest = () =>
  post<{ code: string }>('/api/auth/desktop-handoff')

export const setActiveSchoolRequest = (schoolId: string) =>
  post<{ schoolId: string }>('/api/session/active-school', { schoolId })

export const getActiveSchoolsRequest = () => call<ActiveSchoolsResponse>('/api/session/active-school')

export const getInvitationRequest = (token: string) =>
  call<InvitationPreview>(`/api/invitations/${encodeURIComponent(token)}`)

export const acceptInvitationRequest = (
  token: string,
  account?: { password: string; firstName: string; lastName: string },
) =>
  post<{ schoolId: string }>(
    `/api/invitations/${encodeURIComponent(token)}/accept`,
    account ? { account } : undefined,
  )

export const createInvitationRequest = (input: { email: string; role: InvitableRole }) =>
  post<{ url: string }>('/api/invitations', input)
