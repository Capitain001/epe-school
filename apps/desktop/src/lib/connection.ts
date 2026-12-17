import { useSyncExternalStore } from 'react'

// Dernier état connu du serveur, déduit des appels réels (aucune requête de sondage en plus).
export type ConnectionState = 'unknown' | 'online' | 'offline'

let state: ConnectionState = 'unknown'
const listeners = new Set<() => void>()

export function reportConnection(next: ConnectionState) {
  if (next === state) return
  state = next
  listeners.forEach((listener) => listener())
}

export function useConnection(): ConnectionState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    () => state,
  )
}
