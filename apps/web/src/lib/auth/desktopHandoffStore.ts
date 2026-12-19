// src/lib/auth/desktopHandoffStore.ts
// Stockage mémoire des codes d'échange à usage unique (web → app Desktop via deep-link).
// Partagé sur globalThis pour fonctionner entre bundles distincts en build Next.js standalone.
import { randomBytes } from 'node:crypto'

export type DesktopHandoffPayload = {
  token: string
  userId: string
  schoolId: string
  schoolName: string
}

type StoredEntry = DesktopHandoffPayload & { expiresAt: number }

const HANDOFF_TTL_MS = 60_000
const MAX_PENDING_CODES = 128

const globalForHandoff = globalThis as unknown as {
  __desktopHandoffCodes?: Map<string, StoredEntry>
}

function getStore(): Map<string, StoredEntry> {
  return (globalForHandoff.__desktopHandoffCodes ??= new Map())
}

function pruneExpired(store: Map<string, StoredEntry>, now: number) {
  for (const [key, entry] of store) {
    if (entry.expiresAt <= now) store.delete(key)
  }
}

export function createDesktopHandoffCode(payload: DesktopHandoffPayload, now = Date.now()): string {
  const store = getStore()
  pruneExpired(store, now)
  if (store.size >= MAX_PENDING_CODES) {
    const oldestKey = store.keys().next().value
    if (oldestKey) store.delete(oldestKey)
  }
  const code = randomBytes(32).toString('hex')
  store.set(code, { ...payload, expiresAt: now + HANDOFF_TTL_MS })
  return code
}

export function consumeDesktopHandoffCode(code: string, now = Date.now()): DesktopHandoffPayload | null {
  const store = getStore()
  pruneExpired(store, now)
  const entry = store.get(code)
  if (!entry) return null
  store.delete(code)
  if (entry.expiresAt <= now) return null
  return {
    token: entry.token,
    userId: entry.userId,
    schoolId: entry.schoolId,
    schoolName: entry.schoolName,
  }
}
