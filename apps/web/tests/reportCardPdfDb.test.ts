// T3 Lot 2 — Bulletins PDF sur vrai PGlite + stockage disque réel :
// snapshot schemaVersion: 2 (école, période, rang/stats classe, absences),
// cache disque ReportCard.pdfPath (autorisé par trigger 50_evaluation.sql),
// régénération après perte du fichier local, filigrane REVOKED, isolation 404 et lot de classe.
import { afterAll, beforeAll, describe, expect, mock, test } from 'bun:test'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { PDFDocument } from 'pdf-lib'

mock.module('server-only', () => ({}))
mock.module('next/cache', () => ({ revalidateTag: () => {}, updateTag: () => {}, cacheLife: () => {}, cacheTag: () => {} }))

type Modules = {
  publish: typeof import('@/modules/evaluation/publishReportCard').publishReportCard
  pdf: typeof import('@/modules/evaluation/reportCardPdf')
  revoke: typeof import('@/services/report-card/server').revokeReportCard
  storage: typeof import('@/lib/storage/storedFiles')
  prisma: typeof import('@/lib/prisma').prisma
}

const isPdf = (bytes: Uint8Array) =>
  bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d

let root: string
let m: Modules
let db: { query: <T = unknown>(sql: string, params?: unknown[]) => Promise<{ rows: T[] }> }
let schoolA: string
let schoolB: string
let classroomId: string
let termId: string
let enrollment1Id: string
let enrollment2Id: string

beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'epe-t3-lot2-'))
  process.env.DB_DRIVER = 'pglite'
  process.env.PGLITE_DATA_DIR = path.join(root, 'data')
  process.env.STORAGE_DIR = path.join(root, 'storage')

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
  const seriesId = randomUUID()
  const yearId = randomUUID()
  termId = randomUUID()
  const subject1Id = randomUUID()
  const subject2Id = randomUUID()
  classroomId = randomUUID()
  const teacherUserId = randomUUID()
  const teacherId = randomUUID()
  const student1UserId = randomUUID()
  const student1Id = randomUUID()
  const student2UserId = randomUUID()
  const student2Id = randomUUID()
  enrollment1Id = randomUUID()
  enrollment2Id = randomUUID()
  const eval1Id = randomUUID()
  const eval2Id = randomUUID()
  const councilId = randomUUID()
  const periodId = randomUUID()
  const slotId = randomUUID()

  await db.query(`INSERT INTO "public"."Organization" ("id","name","updatedAt") VALUES ($1,'Org',now())`, [orgId])
  await db.query(
    `INSERT INTO "public"."School" ("id","organizationId","name","slug","country","settings","updatedAt") VALUES ($1,$2,'Lycée Moderne de Lomé','lycee-lome','TG','{"address":"Bd du 13 Janvier","phone":"+228 22 00 00 00"}'::jsonb,now())`,
    [schoolA, orgId],
  )
  await db.query(
    `INSERT INTO "public"."School" ("id","organizationId","name","slug","country","updatedAt") VALUES ($1,$2,'Autre École','autre-ecole','TG',now())`,
    [schoolB, orgId],
  )

  await db.query(`INSERT INTO "public"."Cycle" ("id","schoolId","name","order","updatedAt") VALUES ($1,$2,'Lycée',1,now())`, [cycleId, schoolA])
  await db.query(`INSERT INTO "public"."GradeLevel" ("id","schoolId","cycleId","name","order","updatedAt") VALUES ($1,$2,$3,'Terminale',1,now())`, [levelId, schoolA, cycleId])
  await db.query(`INSERT INTO "public"."Series" ("id","schoolId","name","updatedAt") VALUES ($1,$2,'D',now())`, [seriesId, schoolA])
  await db.query(`INSERT INTO "public"."AcademicYear" ("id","schoolId","name","startDate","endDate","isCurrent","updatedAt") VALUES ($1,$2,'2026-2027','2026-09-01','2027-06-30',true,now())`, [yearId, schoolA])
  await db.query(`INSERT INTO "public"."Term" ("id","schoolId","academicYearId","name","startDate","endDate","updatedAt") VALUES ($1,$2,$3,'Trimestre 1','2026-09-01','2026-12-20',now())`, [termId, schoolA, yearId])
  await db.query(`INSERT INTO "public"."Subject" ("id","schoolId","name","code","updatedAt") VALUES ($1,$2,'Mathématiques','MATH',now())`, [subject1Id, schoolA])
  await db.query(`INSERT INTO "public"."Subject" ("id","schoolId","name","code","updatedAt") VALUES ($1,$2,'Français','FR',now())`, [subject2Id, schoolA])

  await db.query(`INSERT INTO "public"."User" ("id","firstName","lastName","updatedAt") VALUES ($1,'Komi','Agbeko',now())`, [teacherUserId])
  await db.query(`INSERT INTO "public"."Teacher" ("id","schoolId","userId","updatedAt") VALUES ($1,$2,$3,now())`, [teacherId, schoolA, teacherUserId])
  await db.query(
    `INSERT INTO "public"."Classroom" ("id","schoolId","academicYearId","gradeLevelId","seriesId","mainTeacherId","name","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,'Tle D1',now())`,
    [classroomId, schoolA, yearId, levelId, seriesId, teacherId],
  )
  await db.query(`INSERT INTO "public"."ClassSubject" ("schoolId","classroomId","subjectId","teacherId","coefficient") VALUES ($1,$2,$3,$4,4)`, [schoolA, classroomId, subject1Id, teacherId])
  await db.query(`INSERT INTO "public"."ClassSubject" ("schoolId","classroomId","subjectId","teacherId","coefficient") VALUES ($1,$2,$3,$4,2)`, [schoolA, classroomId, subject2Id, teacherId])

  await db.query(`INSERT INTO "public"."User" ("id","firstName","lastName","dateOfBirth","birthPlace","updatedAt") VALUES ($1,'Afi','Mensah','2009-04-12','Lomé',now())`, [student1UserId])
  await db.query(`INSERT INTO "public"."Student" ("id","schoolId","userId","matricule","updatedAt") VALUES ($1,$2,$3,'ELV-001',now())`, [student1Id, schoolA, student1UserId])
  await db.query(`INSERT INTO "public"."Enrollment" ("id","schoolId","studentId","classroomId","updatedAt") VALUES ($1,$2,$3,$4,now())`, [enrollment1Id, schoolA, student1Id, classroomId])

  await db.query(`INSERT INTO "public"."User" ("id","firstName","lastName","updatedAt") VALUES ($1,'Kofi','Boko',now())`, [student2UserId])
  await db.query(`INSERT INTO "public"."Student" ("id","schoolId","userId","matricule","updatedAt") VALUES ($1,$2,$3,'ELV-002',now())`, [student2Id, schoolA, student2UserId])
  await db.query(`INSERT INTO "public"."Enrollment" ("id","schoolId","studentId","classroomId","updatedAt") VALUES ($1,$2,$3,$4,now())`, [enrollment2Id, schoolA, student2Id, classroomId])

  await db.query(`INSERT INTO "public"."ClassCouncil" ("id","schoolId","classroomId","termId","isClosed","updatedAt") VALUES ($1,$2,$3,$4,true,now())`, [councilId, schoolA, classroomId, termId])
  await db.query(`INSERT INTO "public"."Evaluation" ("id","schoolId","classroomId","subjectId","termId","type","maxScore","coefficient","updatedAt") VALUES ($1,$2,$3,$4,$5,'COMPOSITION',20,1,now())`, [eval1Id, schoolA, classroomId, subject1Id, termId])
  await db.query(`INSERT INTO "public"."Evaluation" ("id","schoolId","classroomId","subjectId","termId","type","maxScore","coefficient","updatedAt") VALUES ($1,$2,$3,$4,$5,'DEVOIR',20,1,now())`, [eval2Id, schoolA, classroomId, subject2Id, termId])

  // Élève 1 : 17 en Maths (coef 4), 14 en Français (coef 2) → moy 16.00 (rang 1)
  await db.query(`INSERT INTO "public"."Grade" ("schoolId","evaluationId","enrollmentId","score","status","updatedAt") VALUES ($1,$2,$3,17,'GRADED',now())`, [schoolA, eval1Id, enrollment1Id])
  await db.query(`INSERT INTO "public"."Grade" ("schoolId","evaluationId","enrollmentId","score","status","updatedAt") VALUES ($1,$2,$3,14,'GRADED',now())`, [schoolA, eval2Id, enrollment1Id])

  // Élève 2 : 11 en Maths, 14 en Français → moy 12.00 (rang 2)
  await db.query(`INSERT INTO "public"."Grade" ("schoolId","evaluationId","enrollmentId","score","status","updatedAt") VALUES ($1,$2,$3,11,'GRADED',now())`, [schoolA, eval1Id, enrollment2Id])
  await db.query(`INSERT INTO "public"."Grade" ("schoolId","evaluationId","enrollmentId","score","status","updatedAt") VALUES ($1,$2,$3,14,'GRADED',now())`, [schoolA, eval2Id, enrollment2Id])

  // Une absence justifiée et un retard pour élève 1
  await db.query(`INSERT INTO "public"."TimePeriod" ("id","schoolId","label","order","startTime","endTime","updatedAt") VALUES ($1,$2,'M1',1,'07:30','08:25',now())`, [periodId, schoolA])
  await db.query(`INSERT INTO "public"."TimetableSlot" ("id","schoolId","classroomId","subjectId","teacherId","periodId","dayOfWeek","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,1,now())`, [slotId, schoolA, classroomId, subject1Id, teacherId, periodId])
  await db.query(`INSERT INTO "public"."Attendance" ("schoolId","enrollmentId","slotId","date","status","justified","recordedById","updatedAt") VALUES ($1,$2,$3,'2026-10-12','ABSENT',true,$4,now())`, [schoolA, enrollment1Id, slotId, teacherUserId])
  await db.query(`INSERT INTO "public"."Attendance" ("schoolId","enrollmentId","slotId","date","status","justified","recordedById","updatedAt") VALUES ($1,$2,$3,'2026-10-19','LATE',false,$4,now())`, [schoolA, enrollment1Id, slotId, teacherUserId])

  m = {
    publish: (await import('@/modules/evaluation/publishReportCard')).publishReportCard,
    pdf: await import('@/modules/evaluation/reportCardPdf'),
    revoke: (await import('@/services/report-card/server')).revokeReportCard,
    storage: await import('@/lib/storage/storedFiles'),
    prisma: (await import('@/lib/prisma')).prisma,
  }
}, 180_000)

afterAll(async () => {
  await m?.prisma.$disconnect().catch(() => {})
  await rm(root, { recursive: true, force: true })
})

describe('T3 Lot 2 — Bulletins PDF (snapshot v2, cache disque, REVOKED et lot classe)', () => {
  let card1Id: string
  let card2Id: string

  test('publishReportCard fige schemaVersion: 2 avec établissement, rang/stats de classe et absences', async () => {
    const c1 = await m.publish(schoolA, { enrollmentId: enrollment1Id, termId, absentAsZero: false })
    const c2 = await m.publish(schoolA, { enrollmentId: enrollment2Id, termId, absentAsZero: false })
    card1Id = c1.id
    card2Id = c2.id

    const row = (await db.query<{ data: Record<string, unknown> }>(`SELECT "data" FROM "public"."ReportCard" WHERE "id" = $1::uuid`, [card1Id])).rows[0]!
    const data = row.data as {
      schemaVersion: number
      school: { name: string }
      academicYear: { name: string }
      term: { name: string }
      generalAverage: number
      classStats: { studentCount: number; rank: number; classAverage: number; minAverage: number; maxAverage: number }
      attendanceSummary: { absentCount: number; lateCount: number; justifiedCount: number }
    }

    expect(data.schemaVersion).toBe(2)
    expect(data.school.name).toBe('Lycée Moderne de Lomé')
    expect(data.academicYear.name).toBe('2026-2027')
    expect(data.term.name).toBe('Trimestre 1')
    expect(data.generalAverage).toBe(16)
    expect(data.classStats).toEqual({
      studentCount: 2,
      rank: 1,
      classAverage: 14,
      minAverage: 12,
      maxAverage: 16,
    })
    expect(data.attendanceSummary).toEqual({ absentCount: 1, lateCount: 1, justifiedCount: 1 })
  })

  test('génère le PDF, persiste ReportCard.pdfPath (50_evaluation.sql OK), sert le cache, puis régénère si le disque est vidé', async () => {
    const first = await m.pdf.getOrGenerateReportCardPdf(schoolA, card1Id)
    expect('data' in first).toBe(true)
    if (!('data' in first)) return

    expect(first.data.fromCache).toBe(false)
    expect(isPdf(first.data.bytes)).toBe(true)

    const saved = (await db.query<{ pdfPath: string | null }>(`SELECT "pdfPath" FROM "public"."ReportCard" WHERE "id" = $1::uuid`, [card1Id])).rows[0]!
    expect(saved.pdfPath).toBe(`schools/${schoolA}/report-cards/${card1Id}-v1.pdf`)

    // 2e appel : servi depuis le cache disque, octets strictement identiques
    const second = await m.pdf.getOrGenerateReportCardPdf(schoolA, card1Id)
    expect('data' in second && second.data.fromCache).toBe(true)
    if ('data' in second) {
      expect(Buffer.compare(Buffer.from(second.data.bytes), Buffer.from(first.data.bytes))).toBe(0)
    }

    // Fichier local supprimé (hub réinstallé) → régénéré automatiquement depuis ReportCard.data
    await m.storage.removeStoredFile(saved.pdfPath!)
    const restored = await m.pdf.getOrGenerateReportCardPdf(schoolA, card1Id)
    expect('data' in restored && restored.data.fromCache).toBe(false)
    expect(await m.storage.readStoredFile(saved.pdfPath!)).not.toBeNull()

    // Autre école → 404
    const crossSchool = await m.pdf.getOrGenerateReportCardPdf(schoolB, card1Id)
    expect('error' in crossSchool && crossSchool.status).toBe(404)
  })

  test('impression en lot de la classe assemble les 2 bulletins PUBLISHED en un PDF multi-pages', async () => {
    const batch = await m.pdf.generateClassroomBatchReportCardsPdf(schoolA, classroomId, termId)
    expect('data' in batch).toBe(true)
    if (!('data' in batch)) return

    expect(batch.data.count).toBe(2)
    expect(isPdf(batch.data.bytes)).toBe(true)
    const doc = await PDFDocument.load(batch.data.bytes)
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(2)
  })

  test('bulletin REVOKED : génère un PDF marqué RÉVOQUÉ sans servir le cache PUBLISHED et sort du lot classe', async () => {
    await m.revoke(card2Id, schoolA, 'Erreur de saisie en mathématiques')

    const revokedPdf = await m.pdf.getOrGenerateReportCardPdf(schoolA, card2Id)
    expect('data' in revokedPdf).toBe(true)
    if ('data' in revokedPdf) {
      expect(revokedPdf.data.fromCache).toBe(false)
      expect(revokedPdf.data.fileName).toContain('REVOQUE')
      expect(isPdf(revokedPdf.data.bytes)).toBe(true)
    }

    // Le lot de la classe ne contient plus que le bulletin PUBLISHED (card1)
    const batch = await m.pdf.generateClassroomBatchReportCardsPdf(schoolA, classroomId, termId)
    expect('data' in batch && batch.data.count).toBe(1)
  })
})
