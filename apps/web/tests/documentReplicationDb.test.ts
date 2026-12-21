// T2b — copie cloud des octets des pièces jointes : envoi, reprise après échec, restauration, journal de synchro.
// Vrai PGlite, vrai dossier de stockage, faux stockage S3 en HTTP local (http n'est toléré que sur localhost).
// Lancé avec `bun test` (alias `@/`) ; seuls `server-only` et `next/cache` sont neutralisés.
import { afterAll, beforeAll, describe, expect, mock, test } from 'bun:test'
import { createHash, randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

mock.module('server-only', () => ({}))
mock.module('next/cache', () => ({ revalidateTag: () => {}, updateTag: () => {}, cacheLife: () => {}, cacheTag: () => {} }))

type Modules = {
  store: typeof import('@/modules/document/storeDocumentFile').storeDocumentFile
  read: typeof import('@/modules/document/readDocumentFile').readDocumentFile
  remove: typeof import('@/modules/document/removeDocument').removeDocument
  replicate: typeof import('@/modules/document/replicateDocumentFiles').replicateDocumentFiles
  purgeCloud: typeof import('@/modules/maintenance/purgeCloudDocumentFiles').purgeCloudDocumentFiles
  purgeAll: typeof import('@/modules/maintenance/purgeDocumentFiles').purgeDocumentFiles
  target: typeof import('@/modules/document/replicateDocumentFiles').fileReplicationTarget
  storage: typeof import('@/lib/storage/storedFiles')
  pull: typeof import('@/modules/sync/pullSyncChanges').pullSyncChanges
  policy: typeof import('@/modules/sync/pullPolicy')
  s3Config: typeof import('@/lib/storage/s3').s3Config
  prisma: typeof import('@/lib/prisma').prisma
}

let root: string
let m: Modules
let db: { query: <T = unknown>(sql: string, params?: unknown[]) => Promise<{ rows: T[] }> }
let schoolA: string
let admin: string
let member: string

// Faux stockage : mémoire, sans contrôle de signature (SigV4 est testé à part). `mode` simule les pannes.
const objects = new Map<string, Uint8Array>()
let mode: 'ok' | 'refuse' = 'ok'
let server: ReturnType<typeof Bun.serve>
const requests: string[] = []

const pdf = (label: string) => new TextEncoder().encode(`%PDF-1.4\n% ${label}\n${randomUUID()}\n%%EOF`)
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const actor = () => ({ userId: admin, schoolId: schoolA })
const cloudKey = (bytes: Uint8Array) => `/epe/schools/${schoolA}/documents/${sha(bytes)}`

function useStorage(port: number) {
  Object.assign(process.env, { S3_ENDPOINT: `http://localhost:${port}`, S3_BUCKET: 'epe', S3_ACCESS_KEY_ID: 'AK', S3_SECRET_ACCESS_KEY: 'SK' })
}

async function storeOk(name: string, content?: Uint8Array) {
  const bytes = content ?? pdf(name)
  const result = await m.store(actor(), { resourceType: 'USER', resourceId: member, type: 'GENERAL', name, bytes })
  if ('error' in result) throw new Error(`envoi refusé : ${result.error}`)
  return { id: result.data.id, bytes }
}

const stateOf = async (documentId: string) =>
  (await db.query<{ replicatedAt: Date | null; failures: number; lastError: string | null; contentSha256: string }>(
    `SELECT "replicatedAt","failures","lastError","contentSha256" FROM "public"."DocumentFileReplication" WHERE "documentId" = $1::uuid`, [documentId],
  )).rows[0]

const journalOf = async (documentId: string) =>
  (await db.query<{ op: string }>(`SELECT "op" FROM "public"."SyncChange" WHERE "entity" = 'Document' AND "entityId" = $1::uuid`, [documentId])).rows[0]

beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'epe-doc-repl-'))
  process.env.DB_DRIVER = 'pglite'
  process.env.PGLITE_DATA_DIR = path.join(root, 'data')
  process.env.STORAGE_DIR = path.join(root, 'storage')

  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const key = new URL(request.url).pathname
      requests.push(`${request.method} ${key}`)
      if (mode === 'refuse') return new Response('boom', { status: 500 })
      if (request.method === 'PUT') {
        objects.set(key, new Uint8Array(await request.arrayBuffer()))
        return new Response(null, { status: 200 })
      }
      if (request.method === 'DELETE') return new Response(null, { status: objects.delete(key) ? 204 : 404 })
      const found = objects.get(key)
      if (!found) return new Response(null, { status: 404 })
      return new Response(request.method === 'HEAD' ? null : new Blob([new Uint8Array(found)]), { status: 200 })
    },
  })
  useStorage(server.port as number)

  const { getSharedPgliteDatabase } = await import('@/lib/database/openPgliteDatabase')
  const { applyHubDatabaseSetup } = await import('@/lib/database/applyHubDatabaseSetup')
  const pglite = getSharedPgliteDatabase(process.env.PGLITE_DATA_DIR)
  db = pglite as unknown as typeof db
  await applyHubDatabaseSetup(pglite, path.join(process.cwd(), 'prisma'))

  const organizationId = randomUUID()
  schoolA = randomUUID()
  await db.query(`INSERT INTO "public"."Organization" ("id","name","updatedAt") VALUES ($1,'Org',now())`, [organizationId])
  await db.query(`INSERT INTO "public"."School" ("id","organizationId","name","slug","country","updatedAt") VALUES ($1,$2,'A','ecole-a','CI',now())`, [schoolA, organizationId])
  const person = async (role: 'ADMIN' | 'PERSONNEL') => {
    const id = randomUUID()
    await db.query(`INSERT INTO "public"."User" ("id","firstName","lastName","updatedAt") VALUES ($1,'Test','Personne',now())`, [id])
    await db.query(`INSERT INTO "auth"."AuthUser" ("id","email","name","updatedAt") VALUES ($1,$2,'Test Personne',now())`, [id, `${id}@test.local`])
    await db.query(`INSERT INTO "public"."UserSchool" ("userId","schoolId","role","updatedAt") VALUES ($1,$2,$3::"public"."UserRole",now())`, [id, schoolA, role])
    return id
  }
  admin = await person('ADMIN')
  member = await person('PERSONNEL')

  m = {
    store: (await import('@/modules/document/storeDocumentFile')).storeDocumentFile,
    read: (await import('@/modules/document/readDocumentFile')).readDocumentFile,
    remove: (await import('@/modules/document/removeDocument')).removeDocument,
    replicate: (await import('@/modules/document/replicateDocumentFiles')).replicateDocumentFiles,
    target: (await import('@/modules/document/replicateDocumentFiles')).fileReplicationTarget,
    purgeCloud: (await import('@/modules/maintenance/purgeCloudDocumentFiles')).purgeCloudDocumentFiles,
    purgeAll: (await import('@/modules/maintenance/purgeDocumentFiles')).purgeDocumentFiles,
    storage: await import('@/lib/storage/storedFiles'),
    pull: (await import('@/modules/sync/pullSyncChanges')).pullSyncChanges,
    policy: await import('@/modules/sync/pullPolicy'),
    s3Config: (await import('@/lib/storage/s3')).s3Config,
    prisma: (await import('@/lib/prisma')).prisma,
  }
}, 180_000)

afterAll(async () => {
  server?.stop(true)
  await m?.prisma.$disconnect().catch(() => {})
  await rm(root, { recursive: true, force: true })
})

describe('copie cloud des octets', () => {
  test('sans variables S3 : désactivée, aucune requête', async () => {
    const before = requests.length
    expect(await m.replicate({ config: null })).toMatchObject({ enabled: false, sent: 0 })
    expect(requests.length).toBe(before)
  })

  test('envoi : objet à la clé par empreinte, état en base, rejeu sans effet', async () => {
    const { id, bytes } = await storeOk('envoi.pdf')
    const report = await m.replicate()
    expect(report).toMatchObject({ enabled: true, sent: 1, failed: 0, unreachable: false })
    expect(sha(objects.get(cloudKey(bytes))!)).toBe(sha(bytes))
    expect((await stateOf(id)).replicatedAt).not.toBeNull()

    const puts = requests.filter((r) => r.startsWith('PUT')).length
    expect(await m.replicate()).toMatchObject({ sent: 0, alreadyThere: 0, failed: 0 })
    expect(requests.filter((r) => r.startsWith('PUT')).length).toBe(puts)
  })

  test('même contenu déjà présent dans le compartiment : pas de nouvel envoi, état marqué copié', async () => {
    const { id, bytes } = await storeOk('present.pdf')
    objects.set(cloudKey(bytes), bytes) // déjà là (autre document de même empreinte, ou envoi interrompu avant l'état)
    const puts = requests.filter((r) => r.startsWith('PUT')).length
    expect(await m.replicate()).toMatchObject({ sent: 0, alreadyThere: 1 })
    expect(requests.filter((r) => r.startsWith('PUT')).length).toBe(puts)
    expect((await stateOf(id)).replicatedAt).not.toBeNull()
  })

  test('refus du stockage : échec compté, message court, reprise bloquée par le backoff puis réussie', async () => {
    const { id, bytes } = await storeOk('refus.pdf')
    mode = 'refuse'
    const now = new Date()
    const first = await m.replicate({ now })
    mode = 'ok'
    expect(first.failed + (first.unreachable ? 1 : 0)).toBeGreaterThan(0)
    const failed = await stateOf(id)
    expect(failed.replicatedAt).toBeNull()
    expect(failed.failures).toBe(1)
    expect(failed.lastError!.length).toBeLessThanOrEqual(200)

    expect(await m.replicate({ now })).toMatchObject({ sent: 0, failed: 0 }) // délai de reprise non écoulé
    expect(await m.replicate({ now: new Date(now.getTime() + 60_000) })).toMatchObject({ sent: 1 })
    const done = await stateOf(id)
    expect(done.replicatedAt).not.toBeNull()
    expect(done.failures).toBe(0)
    expect(objects.has(cloudKey(bytes))).toBe(true)
  })

  test('fichier local corrompu : jamais copié sous l’empreinte attendue', async () => {
    const { id, bytes } = await storeOk('corrompu.pdf')
    const row = (await db.query<{ path: string }>(`SELECT "path" FROM "public"."Document" WHERE "id" = $1::uuid`, [id])).rows[0]
    await m.storage.writeStoredFile(row.path, pdf('autre contenu'))
    expect(await m.replicate()).toMatchObject({ sent: 0, failed: 1 })
    expect(objects.has(cloudKey(bytes))).toBe(false)
    expect((await stateOf(id)).lastError).toBe('Empreinte locale différente')
  })

  test('stockage injoignable : arrêt du tour dès le premier échec (pas de martèlement)', async () => {
    await storeOk('injoignable.pdf')
    const closed = Bun.serve({ port: 0, fetch: () => new Response('x') })
    const port = closed.port as number
    closed.stop(true)
    useStorage(port) // autre compartiment = autre `target` : tous les documents sont à (re)copier
    try {
      const report = await m.replicate()
      expect(report).toMatchObject({ sent: 0, failed: 1, unreachable: true })
      const { rows } = await db.query<{ target: string }>(`SELECT "target" FROM "public"."DocumentFileReplication" WHERE "lastError" = 'Stockage injoignable'`)
      expect(rows.length).toBe(1) // un seul document essayé, les autres attendent le tour suivant
      expect(rows[0].target).toContain(`localhost:${port}`)
    } finally {
      useStorage(server.port as number)
    }
  })

  test('document supprimé : jamais envoyé', async () => {
    const { id, bytes } = await storeOk('supprime.pdf')
    expect(await m.remove(actor(), id)).toEqual({ data: { id } })
    await m.replicate({ now: new Date(Date.now() + 3_600_000) })
    expect(objects.has(cloudKey(bytes))).toBe(false)
    expect(await stateOf(id)).toBeUndefined()
  })
})

describe('restauration à la demande', () => {
  async function replicated(name: string) {
    const { id, bytes } = await storeOk(name)
    await m.replicate({ now: new Date(Date.now() + 3_600_000) })
    const row = (await db.query<{ path: string }>(`SELECT "path" FROM "public"."Document" WHERE "id" = $1::uuid`, [id])).rows[0]
    return { id, bytes, path: row.path }
  }

  test('fichier local manquant : repris du cloud, vérifié, remis sur le disque du hub', async () => {
    const { id, bytes, path: key } = await replicated('restaure.pdf')
    await m.storage.removeStoredFile(key)
    expect(await m.storage.readStoredFile(key)).toBeNull()
    const result = await m.read(actor(), id)
    expect('data' in result && sha(result.data.bytes)).toBe(sha(bytes))
    expect(sha((await m.storage.readStoredFile(key))!)).toBe(sha(bytes))
  })

  test('copie cloud altérée : refusée (404), rien écrit sur le disque', async () => {
    const { id, bytes, path: key } = await replicated('altere.pdf')
    await m.storage.removeStoredFile(key)
    objects.set(cloudKey(bytes), pdf('octets différents'))
    expect(await m.read(actor(), id)).toMatchObject({ status: 404 })
    expect(await m.storage.readStoredFile(key)).toBeNull()
  })

  test('sans stockage cloud : 404 comme avant, aucune requête', async () => {
    const { id, path: key } = await replicated('sans-cloud.pdf')
    await m.storage.removeStoredFile(key)
    const saved = { ...process.env }
    for (const name of ['S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY']) delete process.env[name]
    const before = requests.length
    try {
      expect(await m.read(actor(), id)).toMatchObject({ status: 404 })
    } finally {
      Object.assign(process.env, saved)
    }
    expect(requests.length).toBe(before)
  })
})

describe('journal de synchro (D14)', () => {
  test('Document entre dans le journal : UPSERT à l’envoi, DELETE à la suppression logique', async () => {
    const { id } = await storeOk('journal.pdf')
    expect((await journalOf(id)).op).toBe('UPSERT')
    expect(await m.remove(actor(), id)).toEqual({ data: { id } })
    expect((await journalOf(id)).op).toBe('DELETE')
  })

  test('/api/sync/pull (liste enseignant) ne sert jamais Document ; le réplicateur, si', async () => {
    const { id } = await storeOk('pull.pdf')
    const pullActor = { schoolId: schoolA, userId: admin, isOwnershipScoped: false }
    const forTeacher = await m.pull(pullActor, 0, 2000)
    expect(forTeacher.reset).toBe(false)
    expect(forTeacher.changes.some((change) => (change.entity as string) === 'Document')).toBe(false)

    const forHub = await m.pull(pullActor, 0, 2000, m.policy.REPLICATION_SYNC_ENTITIES)
    const change = forHub.changes.find((c) => c.id === id)
    expect(change).toMatchObject({ entity: 'Document', op: 'UPSERT' })
    expect(change && 'data' in change ? Object.keys(change.data) : []).toContain('contentSha256')
  })

  test('acteur limité à ses données : Document jamais projeté, même pour le réplicateur', async () => {
    const { id } = await storeOk('limite.pdf')
    const scoped = await m.pull({ schoolId: schoolA, userId: admin, isOwnershipScoped: true }, 0, 2000, m.policy.REPLICATION_SYNC_ENTITIES)
    const change = scoped.changes.find((c) => c.id === id)
    expect(change && 'data' in change).toBeFalsy()
  })
})

describe('purge des objets cloud', () => {
  const future = () => new Date(Date.now() + 86_400_000) // rétention écoulée pour tout ce qui est supprimé maintenant
  const past = () => new Date(Date.now() - 86_400_000) // rien n'est encore hors rétention
  const stateCount = async (ids: string[]) =>
    Number((await db.query<{ n: string }>(`SELECT count(*) AS n FROM "public"."DocumentFileReplication" WHERE "documentId" = ANY($1::uuid[])`, [ids])).rows[0].n)

  async function pair(name: string) {
    const content = pdf(name)
    const a = await storeOk(`${name}-a.pdf`, content)
    const b = await storeOk(`${name}-b.pdf`, content)
    await m.replicate()
    expect(objects.has(cloudKey(content))).toBe(true)
    return { content, ids: [a.id, b.id] }
  }

  test('contenu partagé : gardé tant qu’un document reste actif, retiré quand tous sont supprimés', async () => {
    const { content, ids } = await pair('partage')
    expect(await m.remove(actor(), ids[0])).toEqual({ data: { id: ids[0] } })
    expect(await m.purgeCloud(future())).toMatchObject({ enabled: true, failed: 0 })
    expect(objects.has(cloudKey(content))).toBe(true) // l'autre document en a encore besoin
    expect(await stateCount(ids)).toBe(2)

    expect(await m.remove(actor(), ids[1])).toEqual({ data: { id: ids[1] } })
    const report = await m.purgeCloud(future())
    expect(report.removedObjects).toBe(1)
    expect(objects.has(cloudKey(content))).toBe(false)
    expect(await stateCount(ids)).toBe(0)

    const again = await m.purgeCloud(future()) // rejouable
    expect(again).toMatchObject({ removedObjects: 0, cleanedStates: 0, failed: 0 })
  })

  test('document supprimé depuis peu : objet gardé (rétention)', async () => {
    const { id, bytes } = await storeOk('retention.pdf')
    await m.replicate()
    expect(await m.remove(actor(), id)).toEqual({ data: { id } })
    expect(await m.purgeCloud(past())).toMatchObject({ removedObjects: 0 })
    expect(objects.has(cloudKey(bytes))).toBe(true)
    expect(await stateCount([id])).toBe(1)
  })

  test('stockage qui refuse : états conservés, aucune erreur levée ; reprise au tour suivant', async () => {
    const { id, bytes } = await storeOk('refus-purge.pdf')
    await m.replicate()
    expect(await m.remove(actor(), id)).toEqual({ data: { id } })
    mode = 'refuse'
    const failed = await m.purgeCloud(future())
    mode = 'ok'
    expect(failed.failed).toBe(1)
    expect(objects.has(cloudKey(bytes))).toBe(true)
    expect(await stateCount([id])).toBe(1)

    expect(await m.purgeCloud(future())).toMatchObject({ failed: 0 })
    expect(objects.has(cloudKey(bytes))).toBe(false)
    expect(await stateCount([id])).toBe(0)
  })

  test('sans stockage cloud : désactivée, aucune requête, états intacts', async () => {
    const { id } = await storeOk('sans-s3-purge.pdf')
    await m.replicate()
    expect(await m.remove(actor(), id)).toEqual({ data: { id } })
    const before = requests.length
    expect(await m.purgeCloud(future(), { config: null })).toEqual({ enabled: false, removedObjects: 0, cleanedStates: 0, failed: 0 })
    expect(requests.length).toBe(before)
    expect(await stateCount([id])).toBe(1)
  })

  test('purge complète : le rapport inclut la partie cloud et un cloud injoignable ne casse pas la purge locale', async () => {
    const { id, bytes } = await storeOk('complete.pdf')
    await m.replicate()
    expect(await m.remove(actor(), id)).toEqual({ data: { id } })
    const report = await m.purgeAll(new Date(), future())
    expect(report.cloud).toMatchObject({ enabled: true, failed: 0 })
    expect(objects.has(cloudKey(bytes))).toBe(false)

    const second = await storeOk('complete-2.pdf')
    await m.replicate()
    expect(await m.remove(actor(), second.id)).toEqual({ data: { id: second.id } })
    mode = 'refuse'
    const degraded = await m.purgeAll(new Date(), future())
    mode = 'ok'
    expect(degraded.cloud.failed).toBe(1)
    expect(degraded.removedDeletedFiles).toBeGreaterThanOrEqual(1) // la purge locale a bien eu lieu
  })
})
