// T2a — intégration au niveau des MODULES (storeDocumentFile, readDocumentFile, removeDocument, purgeDocumentFiles)
// sur un vrai PGlite et un vrai dossier de stockage temporaire. Contrairement à documentStorageDb.test.ts (SQL recopié),
// le vrai code est exécuté, donc ce test tourne avec `bun test` (alias `@/` résolu par tsconfig ; `node --test` ne le sait pas).
// Seuls `server-only` et `next/cache` sont neutralisés : ils n'existent pas hors d'un serveur Next.
import { afterAll, beforeAll, describe, expect, mock, test } from 'bun:test'
import { createHash, randomUUID } from 'node:crypto'
import { mkdtemp, rm, stat, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

mock.module('server-only', () => ({}))
mock.module('next/cache', () => ({ revalidateTag: () => {}, updateTag: () => {}, cacheLife: () => {}, cacheTag: () => {} }))

type Modules = {
  store: typeof import('@/modules/document/storeDocumentFile').storeDocumentFile
  read: typeof import('@/modules/document/readDocumentFile').readDocumentFile
  remove: typeof import('@/modules/document/removeDocument').removeDocument
  purge: typeof import('@/modules/maintenance/purgeDocumentFiles').purgeDocumentFiles
  storage: typeof import('@/lib/storage/storedFiles')
  prisma: typeof import('@/lib/prisma').prisma
}

let root: string
let m: Modules
let db: { query: <T = unknown>(sql: string, params?: unknown[]) => Promise<{ rows: T[] }> }

let schoolA: string
let schoolB: string
const people = { adminA: '', memberA: '', adminB: '', teacherA: '' }

/** Quota simulé : quand défini, getStorageUsage rend cette valeur (les écritures réelles gardent leur incrément conditionnel). */
let usageOverride: { used: number; limit: number | null } | null = null

const pdf = (label: string) => new TextEncoder().encode(`%PDF-1.4\n% ${label}\n${randomUUID()}\n%%EOF`)
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

async function seedPerson(schoolId: string, role: 'ADMIN' | 'TEACHER' | 'PERSONNEL') {
  const id = randomUUID()
  await db.query(`INSERT INTO "public"."User" ("id","firstName","lastName","updatedAt") VALUES ($1,'Test','Personne',now())`, [id])
  await db.query(`INSERT INTO "auth"."AuthUser" ("id","email","name","updatedAt") VALUES ($1,$2,'Test Personne',now())`, [id, `${id}@test.local`])
  await db.query(`INSERT INTO "public"."UserSchool" ("userId","schoolId","role","updatedAt") VALUES ($1,$2,$3::"public"."UserRole",now())`, [id, schoolId, role])
  return id
}

async function used(schoolId: string) {
  const { rows } = await db.query<{ usedStorage: string | number }>(`SELECT "usedStorage" FROM "public"."SchoolUsage" WHERE "schoolId" = $1::uuid`, [schoolId])
  return Number(rows[0]?.usedStorage ?? 0)
}

async function documentRow(id: string) {
  const { rows } = await db.query<{ path: string; deletedAt: Date | null; sizeBytes: number; contentSha256: string }>(
    `SELECT "path","deletedAt","sizeBytes","contentSha256" FROM "public"."Document" WHERE "id" = $1::uuid`, [id],
  )
  return rows[0] ?? null
}

const exists = (key: string) => stat(path.join(root, 'storage', key)).then(() => true, () => false)
const filesOf = async (schoolId: string) => (await m.storage.listStoredFileKeys(`schools/${schoolId}/resources`)).filter((key) => !m.storage.isTemporaryKey(key))

/** Envoi réussi par l'administrateur de l'école A, rattaché à `memberA`. */
async function storeOk(name = 'pv.pdf', bytes = pdf(name), type: 'GENERAL' | 'MEDICAL' = 'GENERAL') {
  const result = await m.store({ userId: people.adminA, schoolId: schoolA }, { resourceType: 'USER', resourceId: people.memberA, type, name, bytes })
  if ('error' in result) throw new Error(`envoi refusé : ${result.error}`)
  return { id: result.data.id, bytes }
}

beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'epe-doc-modules-'))
  process.env.DB_DRIVER = 'pglite'
  process.env.PGLITE_DATA_DIR = path.join(root, 'data')
  process.env.STORAGE_DIR = path.join(root, 'storage')

  const { getSharedPgliteDatabase } = await import('@/lib/database/openPgliteDatabase')
  const { applyHubDatabaseSetup } = await import('@/lib/database/applyHubDatabaseSetup')
  const pglite = getSharedPgliteDatabase(process.env.PGLITE_DATA_DIR)
  db = pglite as unknown as typeof db
  await applyHubDatabaseSetup(pglite, path.join(process.cwd(), 'prisma'))

  // Le vrai module du compteur, sauf `getStorageUsage` quand un test simule un croisement d'envois.
  // Copie des vraies exportations AVANT mock.module : l'espace de noms importé pointerait ensuite vers le mock (récursion).
  const realUsage = { ...(await import('@/services/school-usage/server')) }
  mock.module('@/services/school-usage/server', () => ({ ...realUsage, getStorageUsage: async (schoolId: string) => usageOverride ?? realUsage.getStorageUsage(schoolId) }))

  const organizationId = randomUUID()
  schoolA = randomUUID()
  schoolB = randomUUID()
  await db.query(`INSERT INTO "public"."Organization" ("id","name","updatedAt") VALUES ($1,'Org',now())`, [organizationId])
  for (const [id, slug] of [[schoolA, 'ecole-a'], [schoolB, 'ecole-b']]) {
    await db.query(`INSERT INTO "public"."School" ("id","organizationId","name","slug","country","updatedAt") VALUES ($1,$2,$3,$4,'CI',now())`, [id, organizationId, slug, slug])
  }
  people.adminA = await seedPerson(schoolA, 'ADMIN')
  people.memberA = await seedPerson(schoolA, 'PERSONNEL')
  people.teacherA = await seedPerson(schoolA, 'TEACHER')
  people.adminB = await seedPerson(schoolB, 'ADMIN')

  m = {
    store: (await import('@/modules/document/storeDocumentFile')).storeDocumentFile,
    read: (await import('@/modules/document/readDocumentFile')).readDocumentFile,
    remove: (await import('@/modules/document/removeDocument')).removeDocument,
    purge: (await import('@/modules/maintenance/purgeDocumentFiles')).purgeDocumentFiles,
    storage: await import('@/lib/storage/storedFiles'),
    prisma: (await import('@/lib/prisma')).prisma,
  }
}, 180_000)

afterAll(async () => {
  await m.prisma.$disconnect().catch(() => {})
  await rm(root, { recursive: true, force: true })
})

describe('envoi', () => {
  test('nominal : fichier à sa clé finale, ligne cohérente, compteur incrémenté', async () => {
    const before = await used(schoolA)
    const { id, bytes } = await storeOk('nominal.pdf')
    const row = await documentRow(id)
    expect(row).not.toBeNull()
    expect(row!.path.startsWith(`schools/${schoolA}/resources/USER/${people.memberA}/${id}`)).toBe(true)
    expect(row!.sizeBytes).toBe(bytes.length)
    expect(row!.contentSha256).toBe(sha(bytes))
    expect(await exists(row!.path)).toBe(true)
    expect(await used(schoolA)).toBe(before + bytes.length)
  })

  test('rattachement à une ressource d’une AUTRE école → 404, aucun fichier, aucun compteur', async () => {
    const before = { files: (await filesOf(schoolA)).length, used: await used(schoolA) }
    const result = await m.store({ userId: people.adminA, schoolId: schoolA }, { resourceType: 'USER', resourceId: people.adminB, type: 'GENERAL', name: 'x.pdf', bytes: pdf('x') })
    expect(result).toEqual({ error: 'Élément introuvable', status: 404 })
    expect((await filesOf(schoolA)).length).toBe(before.files)
    expect(await used(schoolA)).toBe(before.used)
  })

  test('droit insuffisant (enseignant sans fonction) → 403, rien d’écrit', async () => {
    const before = (await filesOf(schoolA)).length
    const result = await m.store({ userId: people.teacherA, schoolId: schoolA }, { resourceType: 'USER', resourceId: people.memberA, type: 'GENERAL', name: 'x.pdf', bytes: pdf('x') })
    expect(result).toMatchObject({ status: 403 })
    expect((await filesOf(schoolA)).length).toBe(before)
  })

  test('contenu refusé par signature (faux PDF exécutable) → 400, rien d’écrit', async () => {
    const before = (await filesOf(schoolA)).length
    const fake = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00])
    expect(await m.store({ userId: people.adminA, schoolId: schoolA }, { resourceType: 'USER', resourceId: people.memberA, type: 'GENERAL', name: 'virus.pdf', bytes: fake })).toMatchObject({ status: 400 })
    expect((await filesOf(schoolA)).length).toBe(before)
  })

  test('ROLLBACK : la transaction échoue → le fichier est supprimé, compteur inchangé, l’erreur remonte', async () => {
    const before = { keys: await filesOf(schoolA), used: await used(schoolA) }
    // Contrainte « NOT VALID » : ignore les lignes existantes mais refuse la prochaine insertion de ce nom.
    await db.query(`ALTER TABLE "public"."Document" ADD CONSTRAINT "zz_test_boom" CHECK ("name" <> 'boom.pdf') NOT VALID`)
    try {
      await expect(m.store({ userId: people.adminA, schoolId: schoolA }, { resourceType: 'USER', resourceId: people.memberA, type: 'GENERAL', name: 'boom.pdf', bytes: pdf('boom') })).rejects.toThrow()
    } finally {
      await db.query(`ALTER TABLE "public"."Document" DROP CONSTRAINT "zz_test_boom"`)
    }
    expect(await filesOf(schoolA)).toEqual(before.keys)
    expect(await used(schoolA)).toBe(before.used)
    const { rows } = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM "public"."Document" WHERE "name" = 'boom.pdf'`)
    expect(rows[0]!.n).toBe(0)
  })

  test('croisement à la limite : le contrôle voit de la place, l’incrément conditionnel refuse → 413, fichier supprimé', async () => {
    const bytes = pdf('croisement')
    const keysBefore = await filesOf(schoolA)
    const usedBefore = await used(schoolA)
    // Le contrôle préalable croit qu'il reste de la place ; en base, l'autre envoi a déjà tout pris.
    usageOverride = { used: 0, limit: usedBefore + bytes.length - 1 }
    try {
      const result = await m.store({ userId: people.adminA, schoolId: schoolA }, { resourceType: 'USER', resourceId: people.memberA, type: 'GENERAL', name: 'croise.pdf', bytes })
      expect(result).toMatchObject({ status: 413 })
    } finally {
      usageOverride = null
    }
    expect(await filesOf(schoolA)).toEqual(keysBefore)
    expect(await used(schoolA)).toBe(usedBefore)
  })

  test('quota dépassé dès le contrôle préalable → 413 sans aucune écriture', async () => {
    const keysBefore = await filesOf(schoolA)
    usageOverride = { used: 1000, limit: 1000 }
    try {
      expect(await m.store({ userId: people.adminA, schoolId: schoolA }, { resourceType: 'USER', resourceId: people.memberA, type: 'GENERAL', name: 'plein.pdf', bytes: pdf('plein') })).toMatchObject({ status: 413 })
    } finally {
      usageOverride = null
    }
    expect(await filesOf(schoolA)).toEqual(keysBefore)
  })
})

describe('lecture', () => {
  test('même école : octets identiques à ceux envoyés', async () => {
    const { id, bytes } = await storeOk('lecture.pdf')
    const result = await m.read({ userId: people.adminA, schoolId: schoolA }, id)
    if ('error' in result) throw new Error(result.error)
    expect(Buffer.from(result.data.bytes).equals(Buffer.from(bytes))).toBe(true)
    expect(result.data.mimeType).toBe('application/pdf')
  })

  test('AUTRE école, identifiant inconnu : même réponse 404 (on ne révèle pas l’existence)', async () => {
    const { id } = await storeOk('secret.pdf')
    const foreign = await m.read({ userId: people.adminB, schoolId: schoolB }, id)
    const unknown = await m.read({ userId: people.adminB, schoolId: schoolB }, randomUUID())
    expect(foreign).toEqual({ error: 'Document introuvable', status: 404 })
    expect(foreign).toEqual(unknown)
  })

  test('droit insuffisant → 403 (la ligne existe dans l’école, le droit manque)', async () => {
    const { id } = await storeOk('refus.pdf')
    expect(await m.read({ userId: people.teacherA, schoolId: schoolA }, id)).toMatchObject({ status: 403 })
  })

  test('fichier altéré sur disque → 500 « corrompu » (empreinte vérifiée)', async () => {
    const { id } = await storeOk('altere.pdf')
    const row = (await documentRow(id))!
    await writeFile(path.join(root, 'storage', row.path), pdf('autre contenu'))
    expect(await m.read({ userId: people.adminA, schoolId: schoolA }, id)).toEqual({ error: 'Fichier corrompu', status: 500 })
  })

  test('fichier absent du poste → 404 distinct, la ligne reste', async () => {
    const { id } = await storeOk('absent.pdf')
    const row = (await documentRow(id))!
    await m.storage.removeStoredFile(row.path)
    expect(await m.read({ userId: people.adminA, schoolId: schoolA }, id)).toEqual({ error: 'Fichier introuvable sur ce poste', status: 404 })
    expect(await documentRow(id)).not.toBeNull()
  })

  test('audit au téléchargement : MEDICAL seulement', async () => {
    const medical = await storeOk('certificat.pdf', pdf('certificat'), 'MEDICAL')
    const general = await storeOk('circulaire.pdf', pdf('circulaire'), 'GENERAL')
    const exportsOf = async (id: string) => {
      await new Promise((resolve) => setTimeout(resolve, 100)) // logAuditAsync n'est pas attendu
      const { rows } = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM "public"."AuditLog" WHERE "resourceId" = $1 AND "action" = 'EXPORT'`, [id])
      return rows[0]!.n
    }
    await m.read({ userId: people.adminA, schoolId: schoolA }, medical.id)
    await m.read({ userId: people.adminA, schoolId: schoolA }, general.id)
    expect(await exportsOf(medical.id)).toBe(1)
    expect(await exportsOf(general.id)).toBe(0)
  })
})

describe('suppression et purge', () => {
  const now = () => new Date()
  const days = (n: number) => new Date(Date.now() - n * 24 * 3600 * 1000)

  test('suppression logique : compteur libéré, ligne et fichier conservés, lecture → 404', async () => {
    const { id, bytes } = await storeOk('a-supprimer.pdf')
    const usedBefore = await used(schoolA)
    expect(await m.remove({ userId: people.adminA, schoolId: schoolA }, id)).toEqual({ data: { id } })
    const row = (await documentRow(id))!
    expect(row.deletedAt).not.toBeNull()
    expect(await exists(row.path)).toBe(true)
    expect(await used(schoolA)).toBe(usedBefore - bytes.length)
    expect(await m.read({ userId: people.adminA, schoolId: schoolA }, id)).toMatchObject({ status: 404 })
    // Une deuxième suppression ne libère pas deux fois le compteur.
    expect(await m.remove({ userId: people.adminA, schoolId: schoolA }, id)).toMatchObject({ status: 404 })
    expect(await used(schoolA)).toBe(usedBefore - bytes.length)
  })

  test('suppression par une AUTRE école → 404, rien ne change', async () => {
    const { id } = await storeOk('protege.pdf')
    const usedBefore = await used(schoolA)
    expect(await m.remove({ userId: people.adminB, schoolId: schoolB }, id)).toMatchObject({ status: 404 })
    expect((await documentRow(id))!.deletedAt).toBeNull()
    expect(await used(schoolA)).toBe(usedBefore)
  })

  test('document supprimé : fichier gardé avant 30 jours, retiré après', async () => {
    const { id } = await storeOk('retention.pdf')
    await m.remove({ userId: people.adminA, schoolId: schoolA }, id)
    const key = (await documentRow(id))!.path

    await m.purge(now(), days(30)) // supprimé à l'instant : dans la rétention
    expect(await exists(key)).toBe(true)

    const report = await m.purge(now(), new Date(Date.now() + 60_000)) // la rétention est écoulée
    expect(report.removedDeletedFiles).toBeGreaterThanOrEqual(1)
    expect(await exists(key)).toBe(false)
    expect(await documentRow(id)).not.toBeNull() // la ligne reste : historique
  })

  test('ORPHELIN (plantage entre fichier et transaction) : gardé pendant la grâce, retiré après', async () => {
    const keyFor = (documentId: string) => `schools/${schoolA}/resources/USER/${people.memberA}/${documentId}.pdf`
    const fresh = keyFor(randomUUID())
    const old = keyFor(randomUUID())
    await m.storage.writeStoredFile(fresh, pdf('orphelin récent'))
    await m.storage.writeStoredFile(old, pdf('orphelin ancien'))
    const twoHoursAgo = new Date(Date.now() - 2 * 3600 * 1000)
    await utimes(path.join(root, 'storage', old), twoHoursAgo, twoHoursAgo)

    const report = await m.purge(now(), days(30))
    expect(report.removedOrphanFiles).toBe(1)
    expect(await exists(fresh)).toBe(true) // envoi peut-être en cours : intouchable
    expect(await exists(old)).toBe(false)

    // Une fois la grâce écoulée, le récent part aussi.
    const later = new Date(Date.now() + 2 * 3600 * 1000)
    await m.purge(later, days(30))
    expect(await exists(fresh)).toBe(false)
  })

  test('fichier d’un document ACTIF jamais purgé ; ligne sans fichier signalée, jamais supprimée', async () => {
    const kept = await storeOk('conserve.pdf')
    const lost = await storeOk('perdu.pdf')
    const lostRow = (await documentRow(lost.id))!
    await m.storage.removeStoredFile(lostRow.path)

    const later = new Date(Date.now() + 3 * 3600 * 1000) // bien après la grâce
    const report = await m.purge(later, days(30))
    expect(await exists((await documentRow(kept.id))!.path)).toBe(true)
    expect(report.missingFiles).toContainEqual({ documentId: lost.id, schoolId: schoolA })
    expect((await documentRow(lost.id))!.deletedAt).toBeNull()
  })

  test('compteur : écart signalé, jamais corrigé en silence ; égal à la somme des documents actifs sinon', async () => {
    const { rows } = await db.query<{ total: string | number | null }>(`SELECT COALESCE(sum("sizeBytes"),0) AS total FROM "public"."Document" WHERE "schoolId" = $1::uuid AND "deletedAt" IS NULL`, [schoolA])
    const actual = Number(rows[0]!.total)
    expect(await used(schoolA)).toBe(actual)
    expect((await m.purge(now(), days(30))).storageDrift.filter((row) => row.schoolId === schoolA)).toEqual([])

    await db.query(`UPDATE "public"."SchoolUsage" SET "usedStorage" = "usedStorage" + 7 WHERE "schoolId" = $1::uuid`, [schoolA])
    const drift = (await m.purge(now(), days(30))).storageDrift.filter((row) => row.schoolId === schoolA)
    expect(drift).toEqual([{ schoolId: schoolA, recorded: actual + 7, actual }])
    expect(await used(schoolA)).toBe(actual + 7) // signalé, pas corrigé
  })
})
