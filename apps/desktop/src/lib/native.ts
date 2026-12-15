// Hub embarqué : propre à l'application de l'école (src-tauri/src/hub.rs).
import { invoke } from '@tauri-apps/api/core'

/** Hub lancé sur cet appareil. */
export type LocalHub = { url: string; port: number; hub_id: string }

export function startHub(name?: string): Promise<LocalHub> {
  return invoke<LocalHub>('start_hub', { name })
}

export function stopHub(): Promise<void> {
  return invoke('stop_hub')
}
