// Transport HTTP vers `/api/hub/cloud-link` sur le hub local (hors RPC JSON, via `hubFetch`).
import { NetworkError } from '@epe/rpc'
import { currentHubUrl, hubFetch } from './avatars'
import { buildCloudLinkPath, validateEnrollmentCodeInput, type CloudLinkStatus } from './cloudLinkView'
import { ActionRefused } from './useApiData'

function requireHubUrl(): string {
  const url = currentHubUrl()
  if (!url) throw new NetworkError()
  return url
}

export type CloudLinkFetchResult =
  | { kind: 'ok'; status: CloudLinkStatus }
  | { kind: 'forbidden' }

export async function fetchCloudLinkStatus(): Promise<CloudLinkFetchResult> {
  const response = await hubFetch(buildCloudLinkPath(requireHubUrl()))
  if (response.status === 403) return { kind: 'forbidden' }
  const payload = (await response.json().catch(() => null)) as (CloudLinkStatus & { error?: string }) | null
  if (!response.ok || !payload) {
    throw new ActionRefused(payload?.error ?? 'Impossible de lire l’état de synchronisation cloud.')
  }
  return { kind: 'ok', status: payload }
}

export async function submitCloudEnrollmentCode(code: string): Promise<{
  schoolId: string
  hubId: string
  shortCode: string
  status: string
}> {
  const invalid = validateEnrollmentCodeInput(code)
  if (invalid) throw new ActionRefused(invalid)

  const response = await hubFetch(buildCloudLinkPath(requireHubUrl()), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code }),
  })
  const payload = (await response.json().catch(() => null)) as
    | { schoolId?: string; hubId?: string; shortCode?: string; status?: string; error?: string }
    | null

  if (!response.ok || !payload?.schoolId) {
    throw new ActionRefused(payload?.error ?? 'Le code d’enrôlement a été refusé par le portail cloud.')
  }
  return {
    schoolId: payload.schoolId,
    hubId: payload.hubId ?? '',
    shortCode: payload.shortCode ?? '',
    status: payload.status ?? 'PENDING',
  }
}
