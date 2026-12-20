import { useEffect, useState } from 'react'
import { NetworkError } from '@epe/rpc'
import { hasData } from '@epe/types'
import { toast } from '@epe/ui'
import { describeStudentOperationError, formatStudentOperationError, type OperationFailure } from './describeStudentOperationError'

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

/** Lignes d'un retour d'action `{ data }` (null tant que rien n'est chargé ou si le serveur a refusé). */
export function dataOf<R>(result: R | null): Extract<R, { data: unknown }>['data'] | null {
  return result && hasData(result as { data?: unknown }) ? (result as unknown as { data: never }).data : null
}

/** Le serveur a refusé une écriture : le message est destiné à l'utilisateur. */
export class ActionRefused extends Error {}

/**
 * Données d'un retour d'action ; lève `ActionRefused` si l'action a été refusée.
 * Le message vient du code stable (catalogue des erreurs) ; sans code connu, c'est le texte du serveur.
 */
export function expectData<R>(result: R): Extract<R, { data: unknown }>['data'] {
  if (hasData(result as { data?: unknown })) return (result as { data: never }).data
  const failure = (result && typeof result === 'object' ? result : {}) as OperationFailure
  throw new ActionRefused(formatStudentOperationError(describeStudentOperationError(failure)))
}

/**
 * Exécute des écritures : suit « en cours » et l'erreur à afficher. `run` rend true si tout a été accepté.
 * Un enchaînement où une écriture dépend de la précédente (créer un cycle puis ses niveaux) passe par
 * `expectData`, qui arrête le flux au premier refus. `successMessage` : notification brève après un succès.
 */
export function useActionRunner() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(flow: () => Promise<unknown>, successMessage?: string): Promise<boolean> {
    setBusy(true)
    setError(null)
    try {
      await flow()
      if (successMessage) toast(successMessage)
      return true
    } catch (e) {
      setError(e instanceof ActionRefused ? e.message : failureMessage(e))
      return false
    } finally {
      setBusy(false)
    }
  }

  return { busy, error, setError, run }
}
