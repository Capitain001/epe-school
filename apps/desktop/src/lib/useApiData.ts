import { useEffect, useState } from 'react'
import { NetworkError } from '@epe/rpc'

/** Données `{ data }` d'un retour d'action (hors branche `{ error }`). */
export type DataOf<F extends (...args: never[]) => Promise<unknown>> = Extract<Awaited<ReturnType<F>>, { data: unknown }>['data']

/** Charge une action au montage et à chaque changement de `deps` ; `reload()` relit après une écriture. */
export function useApiData<T>(load: () => Promise<T>, deps: readonly unknown[]) {
  const [state, setState] = useState<{ result: T | null; offline: boolean; loading: boolean }>({
    result: null,
    offline: false,
    loading: true,
  })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let cancelled = false
    setState((current) => ({ ...current, loading: true }))
    load().then(
      (result) => !cancelled && setState({ result, offline: false, loading: false }),
      (error) => !cancelled && setState({ result: null, offline: error instanceof NetworkError, loading: false }),
    )
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version])

  return { ...state, reload: () => setVersion((v) => v + 1) }
}

/** Message affichable pour un échec d'écriture (réseau ou refus du serveur). */
export function failureMessage(error: unknown) {
  return error instanceof NetworkError ? 'Serveur injoignable.' : 'Une erreur est survenue.'
}
