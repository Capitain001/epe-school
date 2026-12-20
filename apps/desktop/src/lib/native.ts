// Hub embarqué : propre à l'application de l'école (src-tauri/src/hub.rs).
import { invoke } from '@tauri-apps/api/core'
import { listen, type UnlistenFn } from '@tauri-apps/api/event'

/** Hub lancé sur cet appareil. */
export type LocalHub = { url: string; port: number; hub_id: string }

export function startHub(name?: string): Promise<LocalHub> {
  return invoke<LocalHub>('start_hub', { name })
}

export function stopHub(): Promise<void> {
  return invoke('stop_hub')
}

export function openExternalUrl(url: string): Promise<void> {
  return invoke('open_external_url', { url })
}

export function openDocumentFile(fileName: string, bytes: Uint8Array): Promise<void> {
  return invoke('open_document_file', { fileName, bytes: Array.from(bytes) })
}

export function onAuthDeepLink(handler: (url: string) => void): Promise<UnlistenFn> {
  return listen<string>('auth-deep-link', (event) => handler(event.payload))
}
