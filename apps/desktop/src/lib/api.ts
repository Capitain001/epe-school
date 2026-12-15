import { createRpcClient } from '@epe/rpc'
import type { ApiClient } from '@web/lib/rpc/contract'
import { httpFetch } from '@epe/client/http'
import type { StoredSession } from '@epe/client/session'

/** Client RPC typé par le contrat serveur (type seul : aucun code serveur n'est embarqué). */
export function createApi(session: StoredSession, onExpired: () => void) {
  return createRpcClient<ApiClient>({
    baseUrl: session.hubUrl,
    getToken: () => session.token,
    getLocalSchoolId: () => session.schoolId,
    fetch: async (input, init) => {
      const res = await httpFetch(input, init)
      if (res.status === 401) onExpired()
      return res
    },
  })
}
