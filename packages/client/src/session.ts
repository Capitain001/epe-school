// Hub choisi dans localStorage ; jeton Bearer dans le coffre du système (crates/tauri-client). En `vite dev` seul
// (navigateur), le jeton ne vit que le temps de la page.
import { invoke } from '@tauri-apps/api/core'
import { inTauri } from './discovery.ts'
import { restoreSession, toPersistedSession, type StoredSession } from './sessionRules.ts'

export type { StoredSession }

const KEY = 'epe.session'

export function normalizeHubUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '')
  return /^https?:\/\//.test(trimmed) ? trimmed : `http://${trimmed}`
}

function readRaw(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

function writeRaw(session: StoredSession | null) {
  try {
    if (session) localStorage.setItem(KEY, JSON.stringify(toPersistedSession(session)))
    else localStorage.removeItem(KEY)
  } catch {
    /* stockage indisponible : la session ne survivra pas au redémarrage */
  }
}

// Les écritures du coffre se font dans l'ordre des appels (déconnexion puis reconnexion rapides)
let tokenQueue: Promise<unknown> = Promise.resolve()

function writeToken(token: string | null) {
  if (!inTauri) return
  tokenQueue = tokenQueue
    .then(() => (token ? invoke('save_session_token', { token }) : invoke('delete_session_token')))
    .catch((error) => console.warn(error))
}

async function readToken(): Promise<string | null> {
  if (!inTauri) return null
  try {
    return await invoke<string | null>('load_session_token')
  } catch (error) {
    console.warn(error)
    return null
  }
}

export async function loadSession(): Promise<StoredSession | null> {
  const raw = readRaw()
  const session = restoreSession(raw, raw ? await readToken() : null)
  // Réécrit sans jeton : efface celui qu'une version précédente laissait en clair
  if (session) writeRaw(session)
  return session
}

export function saveSession(session: StoredSession | null) {
  writeRaw(session)
  writeToken(session?.token ?? null)
}
