On avance par lots, chacun utilisable avant de passer au suivant.

| Lot | Contenu |
|---|---|
| **1. Structure** | Années, trimestres, cycles, niveaux, séries, matières, salles, classes |
| **2. Personnes** | Élèves, inscriptions, enseignants, affectations |
| **3. Appel** | Emploi du temps et écran mobile (moteur de synchro déjà écrit) |
| **4. Personnel** | Fonctions, permissions (mon tableau, sauf correction), liste des membres |
| **5. Notes** | Évaluations, saisie, verrouillage, bulletins |
| **6. Finances** | Frais, paiements, caisse, dépenses |
| **7. Production** | Abonnement, chiffrement local, limitation de débit, desktop |

Je mets la messagerie et les documents **hors v1**. Dites-le si l'un des deux est indispensable.

## Pour aller beaucoup plus vite

Je n'ai pas accès à votre code et le vôtre diverge déjà du mien. **Connectez GitHub dans les réglages de claude.ai** et donnez-moi le nom du dépôt : je travaillerai sur vos vrais fichiers, avec vos composants, et vous n'aurez plus à recopier des extraits. Sans cela, envoyez-moi pour le lot 1 un service existant complet, `src/cache/`, `authAccess` et un écran avec formulaire.

## Tout de suite : des données de test

Ce script remplit une école déjà inscrite, pour essayer l'appel sans attendre les écrans. Il n'a **pas été exécuté ni typé**.

`scripts/seed/seedDemoSchool.ts`

```ts
import { prisma } from '../../src/lib/prisma'

async function seedDemoSchool(email: string) {
  const { userId, schoolId } = await prisma.userSchool.findFirstOrThrow({
    where: { user: { email }, role: 'ADMIN' },
    select: { userId: true, schoolId: true },
  })

  const year = await prisma.academicYear.upsert({
    where: { schoolId_name: { schoolId, name: '2026-2027' } },
    create: { schoolId, name: '2026-2027', startDate: new Date('2026-09-01'), endDate: new Date('2027-07-15'), isCurrent: true },
    update: {},
  })
  await prisma.term.upsert({
    where: { academicYearId_order: { academicYearId: year.id, order: 1 } },
    create: { schoolId, academicYearId: year.id, name: 'Trimestre 1', order: 1, startDate: new Date('2026-09-01'), endDate: new Date('2026-12-20') },
    update: {},
  })
  const cycle = await prisma.cycle.upsert({
    where: { schoolId_name: { schoolId, name: 'Collège' } },
    create: { schoolId, name: 'Collège' },
    update: {},
  })
  const level = await prisma.gradeLevel.upsert({
    where: { schoolId_name: { schoolId, name: '6e' } },
    create: { schoolId, cycleId: cycle.id, name: '6e' },
    update: {},
  })
  const classroom = await prisma.classroom.upsert({
    where: { academicYearId_name: { academicYearId: year.id, name: '6e A' } },
    create: { schoolId, academicYearId: year.id, gradeLevelId: level.id, name: '6e A' },
    update: {},
  })
  const subject = await prisma.subject.upsert({
    where: { schoolId_name: { schoolId, name: 'Mathématiques' } },
    create: { schoolId, name: 'Mathématiques' },
    update: {},
  })

  // L'admin sert aussi d'enseignant de test
  const teacher = await prisma.teacher.upsert({
    where: { userId_schoolId: { userId, schoolId } },
    create: { userId, schoolId },
    update: {},
  })

  for (const dayOfWeek of [1, 2, 3, 4, 5]) {
    const slot = { schoolId, classroomId: classroom.id, subjectId: subject.id, teacherId: teacher.id, dayOfWeek, startTime: '07:30', endTime: '08:25' }
    if (!(await prisma.timetableSlot.findFirst({ where: slot }))) await prisma.timetableSlot.create({ data: slot })
  }

  for (const [index, firstName] of ['Ama', 'Koffi', 'Afi', 'Kossi', 'Akouvi'].entries()) {
    const matricule = `DEMO-${index + 1}`
    const student = await prisma.student.upsert({
      where: { schoolId_matricule: { schoolId, matricule } },
      create: { schoolId, matricule, firstName, lastName: 'Démo' },
      update: {},
    })
    await prisma.enrollment.upsert({
      where: { studentId_classroomId: { studentId: student.id, classroomId: classroom.id } },
      create: { schoolId, studentId: student.id, classroomId: classroom.id },
      update: {},
    })
  }
}

const email = process.argv[2]
if (!email) throw new Error('Usage : seedDemoSchool.ts <email-admin>')
seedDemoSchool(email).finally(() => prisma.$disconnect())
```

```bash
npx tsx --conditions=react-server scripts/seed/seedDemoSchool.ts votre@email.tg
```

À lancer uniquement sur une base de développement. Les élèves sont inscrits à la date du jour : un appel antidaté sera refusé.
