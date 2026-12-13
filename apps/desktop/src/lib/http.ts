import { fetch as tauriFetch } from '@tauri-apps/plugin-http'

// Dans Tauri, le fetch passe par Rust : pas de CORS, tous les en-têtes lisibles (set-auth-token).
// Dans un navigateur (vite dev seul), on retombe sur fetch natif.
const inTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
export const httpFetch: typeof fetch = inTauri ? (tauriFetch as typeof fetch) : fetch.bind(globalThis)
