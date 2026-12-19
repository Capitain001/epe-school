// T2a — intégration SQL sur un vrai PGlite : contraintes de 90_document.sql et compteur de stockage.
// Les requêtes du compteur sont recopiées de services/school-usage/database/school-usage.mutations.ts
// (le fichier importe `@/` et `server-only`, que `node --test` ne résout pas) : toute modification doit être répercutée ici.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, test } from 'node:test'
import { applyHubDatabaseSetup } from '../src/lib/database/applyHubDatabaseSetup.ts'
import { openPgliteDatabase } from '../src/lib/database/openPgliteDatabase.ts'

type Db = ReturnType<typeof openPgliteDatabase>

const SHA = 'a'.repeat(64)
let dataDir: string
let db: Db
let schoolId: string

async function insertDocument(overrides: { sizeBytes?: number; contentSha256?: string } = {}) {
  await db.query(
    `INSERT INTO "public"."Document" ("id","schoolId","resourceType","resourceId","name","path","type","mimeType","sizeBytes","contentSha256")
     VALUES ($1,$2,'STUDENT',$3,'pv.pdf',$4,'GENERAL','application/pdf',$5,$6)`,
    [randomUUID(), schoolId, randomUUID(), `schools/${schoolId}/resources/STUDENT/x/${randomUUID()}.pdf`, overrides.sizeBytes ?? 1000, overrides.contentSha256 ?? SHA],
  )
}

/** Même SQL que reserveStorageInTx : renvoie true si l'incrément a eu lieu. */
async function reserve(bytes: number, limit: number | null) {
  await db.query(
    `INSERT INTO "public"."SchoolUsage" ("id","schoolId","updatedAt") VALUES (gen_random_uuid(), $1::uuid, now()) ON CONFLICT ("schoolId") DO NOTHING`,
    [schoolId],
  )
  const result = await db.query(
    `UPDATE "public"."SchoolUsage" SET "usedStorage" = "usedStorage" + $2, "updatedAt" = now()
     WHERE "schoolId" = $1::uuid AND ($3::bigint IS NULL OR "usedStorage" + $2 <= $3::bigint)`,
    [schoolId, bytes, limit],
  )
  return (result.affectedRows ?? 0) === 1
}

async function release(bytes: number) {
  await db.query(
    `UPDATE "public"."SchoolUsage" SET "usedStorage" = GREATEST("usedStorage" - $2, 0), "updatedAt" = now() WHERE "schoolId" = $1::uuid`,
    [schoolId, bytes],
  )
}

async function used() {
  const { rows } = await db.query<{ usedStorage: string | number }>(`SELECT "usedStorage" FROM "public"."SchoolUsage" WHERE "schoolId" = $1::uuid`, [schoolId])
  return Number(rows[0]?.usedStorage ?? 0)
}

async function resetUsage() {
  await db.query(`DELETE FROM "public"."SchoolUsage" WHERE "schoolId" = $1::uuid`, [schoolId])
}

before(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), 'epe-doc-'))
  db = openPgliteDatabase(dataDir)
  await applyHubDatabaseSetup(db, path.join(process.cwd(), 'prisma'))
  const organizationId = randomUUID()
  schoolId = randomUUID()
  await db.query(`INSERT INTO "public"."Organization" ("id","name","updatedAt") VALUES ($1,'Org',now())`, [organizationId])
  await db.query(`INSERT INTO "public"."School" ("id","organizationId","name","slug","country","updatedAt") VALUES ($1,$2,'École','ecole-test','CI',now())`, [schoolId, organizationId])
})

after(async () => {
  await db.close()
  await rm(dataDir, { recursive: true, force: true })
})

test('contraintes : taille entre 1 et 10 Mo, empreinte SHA-256 en hexadécimal minuscule', async () => {
  await insertDocument({ sizeBytes: 1 })
  await insertDocument({ sizeBytes: 10 * 1024 * 1024 })
  await assert.rejects(insertDocument({ sizeBytes: 0 }), /Document_sizeBytes_check/)
  await assert.rejects(insertDocument({ sizeBytes: 10 * 1024 * 1024 + 1 }), /Document_sizeBytes_check/)
  await assert.rejects(insertDocument({ contentSha256: 'A'.repeat(64) }), /Document_contentSha256_check/)
  await assert.rejects(insertDocument({ contentSha256: 'a'.repeat(63) }), /Document_contentSha256_check/)
})

test('quota : limite null = illimité, sinon refus sans écriture au-delà de la limite', async () => {
  await resetUsage()
  assert.equal(await reserve(5_000, null), true)
  assert.equal(await used(), 5_000)

  await resetUsage()
  assert.equal(await reserve(600, 1_000), true)
  assert.equal(await reserve(400, 1_000), true) // pile à la limite : accepté
  assert.equal(await used(), 1_000)
  assert.equal(await reserve(1, 1_000), false) // refusé, compteur inchangé
  assert.equal(await used(), 1_000)
})

test('quota : deux envois croisés à la limite, un seul passe', async () => {
  await resetUsage()
  await reserve(0, null) // crée la ligne
  await db.query(`UPDATE "public"."SchoolUsage" SET "usedStorage" = 800 WHERE "schoolId" = $1::uuid`, [schoolId])
  const results = await Promise.all([reserve(150, 1_000), reserve(150, 1_000)])
  assert.deepEqual(results.filter(Boolean).length, 1)
  assert.equal(await used(), 950)
})

test('libération : décrémente, jamais sous zéro', async () => {
  await resetUsage()
  await reserve(500, null)
  await release(200)
  assert.equal(await used(), 300)
  await release(10_000)
  assert.equal(await used(), 0)
})

test('recalcul : le compteur peut être comparé à la somme des documents actifs', async () => {
  await db.query(`UPDATE "public"."Document" SET "deletedAt" = now() WHERE "sizeBytes" = 1`)
  const { rows } = await db.query<{ total: string | number | null }>(`SELECT SUM("sizeBytes") AS total FROM "public"."Document" WHERE "schoolId" = $1::uuid AND "deletedAt" IS NULL`, [schoolId])
  assert.equal(Number(rows[0]?.total), 10 * 1024 * 1024)
})
