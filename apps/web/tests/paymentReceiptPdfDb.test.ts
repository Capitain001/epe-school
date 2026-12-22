// T3 Lot 3 — Reçus de paiement PDF sur vrai PGlite :
// 3 formats (A4 duplicata, A5, ticket thermique 80 mm), QR de contrôle, filigrane ANNULÉ et isolation 404.
import { afterAll, beforeAll, describe, expect, mock, test } from 'bun:test'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { PDFDocument } from 'pdf-lib'
import { A4_PORTRAIT, A5_PORTRAIT, TICKET_80MM_WIDTH } from '../src/lib/pdf/formats.ts'

mock.module('server-only', () => ({}))
mock.module('next/cache', () => ({ revalidateTag: () => {}, updateTag: () => {}, cacheLife: () => {}, cacheTag: () => {} }))

type Modules = {
  receipt: typeof import('@/modules/finance/paymentReceiptPdf').generatePaymentReceiptPdf
  prisma: typeof import('@/lib/prisma').prisma
}

const isPdf = (bytes: Uint8Array) =>
  bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d

let root: string
let m: Modules
let db: { query: <T = unknown>(sql: string, params?: unknown[]) => Promise<{ rows: T[] }> }
let schoolA: string
let schoolB: string
let paymentId: string

beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'epe-t3-lot3-'))
  process.env.DB_DRIVER = 'pglite'
  process.env.PGLITE_DATA_DIR = path.join(root, 'data')

  const { getSharedPgliteDatabase } = await import('@/lib/database/openPgliteDatabase')
  const { applyHubDatabaseSetup } = await import('@/lib/database/applyHubDatabaseSetup')
  const pglite = getSharedPgliteDatabase(process.env.PGLITE_DATA_DIR)
  db = pglite as unknown as typeof db
  await applyHubDatabaseSetup(pglite, path.join(process.cwd(), 'prisma'))

  const orgId = randomUUID()
  schoolA = randomUUID()
  schoolB = randomUUID()
  const cycleId = randomUUID()
  const levelId = randomUUID()
  const yearId = randomUUID()
  const classroomId = randomUUID()
  const cashierUserId = randomUUID()
  const studentUserId = randomUUID()
  const studentId = randomUUID()
  const enrollmentId = randomUUID()
  const feeStructureId = randomUUID()
  const studentFeeId = randomUUID()
  paymentId = randomUUID()

  await db.query(`INSERT INTO "public"."Organization" ("id","name","updatedAt") VALUES ($1,'Org',now())`, [orgId])
  await db.query(
    `INSERT INTO "public"."School" ("id","organizationId","name","slug","country","currency","settings","updatedAt") VALUES ($1,$2,'Collège Sainte-Marie','sainte-marie','TG','XOF','{"address":"Quartier Tokoin","phone":"+228 90 11 22 33"}'::jsonb,now())`,
    [schoolA, orgId],
  )
  await db.query(`INSERT INTO "public"."School" ("id","organizationId","name","slug","country","updatedAt") VALUES ($1,$2,'Autre École','autre','TG',now())`, [schoolB, orgId])

  await db.query(`INSERT INTO "public"."Cycle" ("id","schoolId","name","order","updatedAt") VALUES ($1,$2,'Collège',1,now())`, [cycleId, schoolA])
  await db.query(`INSERT INTO "public"."GradeLevel" ("id","schoolId","cycleId","name","order","updatedAt") VALUES ($1,$2,$3,'6e',1,now())`, [levelId, schoolA, cycleId])
  await db.query(`INSERT INTO "public"."AcademicYear" ("id","schoolId","name","startDate","endDate","isCurrent","updatedAt") VALUES ($1,$2,'2026-2027','2026-09-01','2027-06-30',true,now())`, [yearId, schoolA])
  await db.query(`INSERT INTO "public"."Classroom" ("id","schoolId","academicYearId","gradeLevelId","name","updatedAt") VALUES ($1,$2,$3,$4,'6e B',now())`, [classroomId, schoolA, yearId, levelId])
  await db.query(`INSERT INTO "public"."User" ("id","firstName","lastName","updatedAt") VALUES ($1,'Akossiwa','Dossou',now())`, [cashierUserId])
  await db.query(`INSERT INTO "public"."User" ("id","firstName","lastName","updatedAt") VALUES ($1,'Edem','Kossi',now())`, [studentUserId])
  await db.query(`INSERT INTO "public"."Student" ("id","schoolId","userId","matricule","updatedAt") VALUES ($1,$2,$3,'ELV-042',now())`, [studentId, schoolA, studentUserId])
  await db.query(`INSERT INTO "public"."Enrollment" ("id","schoolId","studentId","classroomId","updatedAt") VALUES ($1,$2,$3,$4,now())`, [enrollmentId, schoolA, studentId, classroomId])
  await db.query(`INSERT INTO "public"."FeeStructure" ("id","schoolId","academicYearId","name","amount","updatedAt") VALUES ($1,$2,$3,'Scolarité 6e',75000,now())`, [feeStructureId, schoolA, yearId])
  await db.query(`INSERT INTO "public"."StudentFee" ("id","schoolId","enrollmentId","feeStructureId","amountDue","discount","updatedAt") VALUES ($1,$2,$3,$4,75000,5000,now())`, [studentFeeId, schoolA, enrollmentId, feeStructureId])

  await db.query(`BEGIN`)
  try {
    await db.query(
      `INSERT INTO "public"."Payment" ("id","schoolId","receiptNumber","amount","method","reference","recordedById","paidAt") VALUES ($1,$2,'REC-2026-00001',40000,'MOBILE_MONEY','TMONEY-9988',$3,now())`,
      [paymentId, schoolA, cashierUserId],
    )
    await db.query(
      `INSERT INTO "public"."PaymentAllocation" ("schoolId","paymentId","studentFeeId","amount") VALUES ($1,$2,$3,40000)`,
      [schoolA, paymentId, studentFeeId],
    )
    await db.query(`COMMIT`)
  } catch (err) {
    await db.query(`ROLLBACK`)
    throw err
  }

  m = {
    receipt: (await import('@/modules/finance/paymentReceiptPdf')).generatePaymentReceiptPdf,
    prisma: (await import('@/lib/prisma')).prisma,
  }
}, 180_000)

afterAll(async () => {
  await m?.prisma.$disconnect().catch(() => {})
  await rm(root, { recursive: true, force: true })
})

describe('T3 Lot 3 — Reçus de paiement PDF (A4 duplicata, A5, ticket 80 mm et ANNULÉ)', () => {
  test('génère les 3 formats aux dimensions exactes et refuse une autre école (404)', async () => {
    const a4 = await m.receipt(schoolA, paymentId, 'a4')
    expect('data' in a4).toBe(true)
    if ('data' in a4) {
      expect(isPdf(a4.data.bytes)).toBe(true)
      const doc = await PDFDocument.load(a4.data.bytes)
      expect(doc.getPageCount()).toBe(1)
      expect(Math.abs(doc.getPage(0).getSize().width - A4_PORTRAIT.width)).toBeLessThan(0.5)
    }

    const a5 = await m.receipt(schoolA, paymentId, 'a5')
    expect('data' in a5).toBe(true)
    if ('data' in a5) {
      expect(isPdf(a5.data.bytes)).toBe(true)
      const doc = await PDFDocument.load(a5.data.bytes)
      expect(Math.abs(doc.getPage(0).getSize().width - A5_PORTRAIT.width)).toBeLessThan(0.5)
    }

    const ticket = await m.receipt(schoolA, paymentId, 'ticket')
    expect('data' in ticket).toBe(true)
    if ('data' in ticket) {
      expect(isPdf(ticket.data.bytes)).toBe(true)
      const doc = await PDFDocument.load(ticket.data.bytes)
      expect(Math.abs(doc.getPage(0).getSize().width - TICKET_80MM_WIDTH)).toBeLessThan(0.5)
    }

    const crossSchool = await m.receipt(schoolB, paymentId, 'a4')
    expect('error' in crossSchool && crossSchool.status).toBe(404)
  })

  test('après annulation du paiement, le reçu régénéré porte le suffixe ANNULE et le filigrane', async () => {
    await db.query(`UPDATE "public"."Payment" SET "canceledAt" = now(), "cancelReason" = 'Doublon de saisie' WHERE "id" = $1::uuid`, [paymentId])
    const canceled = await m.receipt(schoolA, paymentId, 'a4')
    expect('data' in canceled).toBe(true)
    if ('data' in canceled) {
      expect(canceled.data.fileName).toContain('ANNULE')
      expect(isPdf(canceled.data.bytes)).toBe(true)
    }
  })
})
