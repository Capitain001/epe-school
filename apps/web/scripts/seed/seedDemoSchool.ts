// scripts/seed/seedDemoSchool.ts
// Remplit une école DÉJÀ INSCRITE (ADMIN = l'email donné) avec des données de test :
// année + trimestre, cycle/niveau, classe, matières (+ coefficients), salle, enseignant (= l'admin),
// emploi du temps (lundi→vendredi) et 5 élèves inscrits.
// Idempotent (upserts / findFirst). À lancer UNIQUEMENT sur une base de développement :
//
//   bun run seed:demo votre@email.tg
//
// Sur un hub : fermer d'abord l'application (PGlite n'accepte qu'un processus), puis définir
// DB_DRIVER=pglite et PGLITE_DATA_DIR=<données de l'application>/hub/data.
//
// Les élèves sont inscrits à la date du jour : un appel antidaté sera refusé par le moteur de synchro.
import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaPGlite } from 'pglite-prisma-adapter'
import { PrismaClient } from '../../src/generated/prisma/client'
import { openPgliteDatabase } from '../../src/lib/database/openPgliteDatabase'
import { resolveDatabaseDriver } from '../../src/lib/database/resolveDatabaseDriver'

if (process.env.NODE_ENV === 'production') throw new Error('seedDemoSchool : interdit en production.')
const email = process.argv[2]
if (!email) throw new Error('Usage : bun run seed:demo <email-admin>')

const config = resolveDatabaseDriver(process.env)
const pglite = config.driver === 'pglite' ? openPgliteDatabase(config.dataDir) : null
const prisma = new PrismaClient({
  adapter: pglite ? new PrismaPGlite(pglite) : new PrismaPg({ connectionString: process.env.DATABASE_URL }),
})

async function seedDemoSchool() {
  const { userId, schoolId } = await prisma.userSchool.findFirstOrThrow({
    where: { user: { authUser: { is: { email: email.trim().toLowerCase() } } }, role: 'ADMIN' },
    select: { userId: true, schoolId: true },
  })

  const year = await prisma.academicYear.upsert({
    where: { schoolId_name: { schoolId, name: '2026-2027' } },
    create: { schoolId, name: '2026-2027', startDate: new Date('2026-09-01'), endDate: new Date('2027-07-15'), isCurrent: true },
    update: {},
  })
  const existingTerm = await prisma.term.findFirst({
    where: { academicYearId: year.id, name: 'Trimestre 1' },
    select: { id: true },
  })
  if (!existingTerm) {
    const defaultStart = new Date('2026-09-01')
    const defaultEnd = new Date('2026-12-20')
    const startDate = year.startDate > defaultStart ? year.startDate : defaultStart
    const endDate = year.endDate < defaultEnd || defaultEnd <= startDate ? year.endDate : defaultEnd
    await prisma.term.create({
      data: { schoolId, academicYearId: year.id, name: 'Trimestre 1', startDate, endDate },
    })
  }

  const cycle = await prisma.cycle.upsert({
    where: { schoolId_name: { schoolId, name: 'Collège' } },
    create: { schoolId, name: 'Collège', order: 1 },
    update: {},
  })
  const level = await prisma.gradeLevel.upsert({
    where: { schoolId_name: { schoolId, name: '6e' } },
    create: { schoolId, cycleId: cycle.id, name: '6e', order: 1 },
    update: {},
  })
  const classroom = await prisma.classroom.upsert({
    where: { academicYearId_name: { academicYearId: year.id, name: '6e A' } },
    create: { schoolId, academicYearId: year.id, gradeLevelId: level.id, name: '6e A', maxStudents: 40 },
    update: {},
  })
  const room = await prisma.room.upsert({
    where: { schoolId_name: { schoolId, name: 'Salle 1' } },
    create: { schoolId, name: 'Salle 1', capacity: 40 },
    update: {},
  })

  // L'admin sert aussi d'enseignant de test.
  const teacher = await prisma.teacher.upsert({
    where: { userId_schoolId: { userId, schoolId } },
    create: { userId, schoolId },
    update: {},
  })

  const subjects = [
    { name: 'Mathématiques', code: 'MATH', coefficient: 4 },
    { name: 'Français', code: 'FR', coefficient: 4 },
    { name: 'Anglais', code: 'ANG', coefficient: 2 },
  ]
  const created: { id: string; name: string }[] = []
  for (const { name, code, coefficient } of subjects) {
    const subject = await prisma.subject.upsert({
      where: { schoolId_name: { schoolId, name } },
      create: { schoolId, name, code },
      update: {},
    })
    await prisma.classSubject.upsert({
      where: { classroomId_subjectId: { classroomId: classroom.id, subjectId: subject.id } },
      create: { schoolId, classroomId: classroom.id, subjectId: subject.id, teacherId: teacher.id, coefficient },
      update: {},
    })
    created.push(subject)
  }

  const period = await prisma.timePeriod.upsert({
    where: { schoolId_order: { schoolId, order: 1 } },
    create: { schoolId, label: 'M1', order: 1, startTime: '07:30', endTime: '08:25', isBreak: false },
    update: {},
  })

  // Emploi du temps : une séance par jour, matières en rotation.
  for (const dayOfWeek of [1, 2, 3, 4, 5]) {
    const subject = created[(dayOfWeek - 1) % created.length]
    const slot = {
      schoolId, classroomId: classroom.id, subjectId: subject.id, teacherId: teacher.id,
      roomId: room.id, dayOfWeek, periodId: period.id,
    }
    if (!(await prisma.timetableSlot.findFirst({ where: { ...slot, deletedAt: null } }))) {
      await prisma.timetableSlot.create({ data: slot })
    }
  }

  for (const [index, firstName] of ['Ama', 'Koffi', 'Afi', 'Kossi', 'Akouvi'].entries()) {
    const matricule = `DEMO-${index + 1}`
    const student = await prisma.student.upsert({
      where: { schoolId_matricule: { schoolId, matricule } },
      create: {
        school: { connect: { id: schoolId } },
        matricule,
        user: { create: { firstName, lastName: 'Démo', sex: index % 2 === 0 ? 'FEMALE' : 'MALE' } },
      },
      update: {},
    })
    await prisma.enrollment.upsert({
      where: { studentId_classroomId: { studentId: student.id, classroomId: classroom.id } },
      create: { schoolId, studentId: student.id, classroomId: classroom.id },
      update: {},
    })
  }
  console.log(`✓ École de démo prête (schoolId ${schoolId}) — classe « 6e A », 5 élèves, 5 séances.`)
}

seedDemoSchool()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
    await pglite?.close() // écrit le dossier de données avant de quitter
  })
