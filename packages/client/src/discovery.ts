// Hubs vus sur le réseau local (commandes de `crates/tauri-client`).
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { useEffect, useState } from 'react'

export const inTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

/** Hub vu sur le réseau local (balise UDP). `host` est l'adresse d'où vient la balise. */
export type DiscoveredHub = { host: string; port: number; name: string; hub: string }

export function hubUrlOf(hub: DiscoveredHub): string {
  return `http://${hub.host}:${hub.port}`
}

/** Hubs du réseau local, tenus à jour tant que l'écran est monté. Vide hors Tauri. */
export function useDiscoveredHubs(): { hubs: DiscoveredHub[]; error: string | null } {
  const [hubs, setHubs] = useState<DiscoveredHub[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!inTauri) return
    let cancelled = false
    let unlisten: (() => void) | undefined

    listen<DiscoveredHub[]>('hubs-changed', (event) => setHubs(event.payload)).then((off) => {
      if (cancelled) off()
      else unlisten = off
    })
    // L'écoute reste ouverte (idempotent) : revenir sur l'écran ne la relance pas
    invoke('discover_start')
      .then(() => invoke<DiscoveredHub[]>('discovered_hubs'))
      .then((current) => !cancelled && setHubs(current))
      .catch((e) => !cancelled && setError(String(e)))

    return () => {
      cancelled = true
      unlisten?.()
    }
  }, [])

  return { hubs, error }
}
