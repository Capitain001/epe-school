import { createRpcClient } from '@epe/rpc'
import type { ApiClient } from '@web/lib/rpc/contract'
import { httpFetch } from '@epe/client/http'
import type { StoredSession } from '@epe/client/session'
import { reportConnection } from './connection'
import { configureAvatars } from './avatars'

/** Client RPC typé par le contrat serveur (type seul : aucun code serveur n'est embarqué). */
export function createApi(session: StoredSession, onExpired: () => void) {
  // Les photos passent par le même hub et la même session (routes HTTP dédiées, hors RPC JSON).
  configureAvatars({ hubUrl: session.hubUrl, getToken: () => session.token, getLocalSchoolId: () => session.schoolId, onExpired })
  return createRpcClient<ApiClient>({
    baseUrl: session.hubUrl,
    getToken: () => session.token,
    getLocalSchoolId: () => session.schoolId,
    fetch: async (input, init) => {
      let res: Response
      try {
        res = await httpFetch(input, init)
      } catch (error) {
        reportConnection('offline')
        throw error
      }
      reportConnection('online')
      if (res.status === 401) onExpired()
      return res
    },
  })
}
