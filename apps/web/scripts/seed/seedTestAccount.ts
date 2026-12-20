// scripts/seed/seedTestAccount.ts
// Crée ou réinitialise un compte ADMIN de développement et son école (idempotent).
// À lancer UNIQUEMENT hors production :
//
//   bun run seed:test-account [email] [password] [schoolName]
//
// Par défaut : test@gmail.com / 12345678 / "Ecole Test".
import 'dotenv/config'
import { hashPassword } from 'better-auth/crypto'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaPGlite } from 'pglite-prisma-adapter'
import { PrismaClient } from '../../src/generated/prisma/client'
import { ensureDefaultPlans } from '../../src/lib/database/defaultPlans'
import { openPgliteDatabase } from '../../src/lib/database/openPgliteDatabase'
import { resolveDatabaseDriver } from '../../src/lib/database/resolveDatabaseDriver'

if (process.env.NODE_ENV === 'production') {
  throw new Error('seedTestAccount : interdit en production.')
}

const email = (process.argv[2] ?? 'test@gmail.com').trim().toLowerCase()
const password = process.argv[3] ?? '12345678'
const schoolName = (process.argv[4] ?? 'Ecole Test').trim()

if (password.length < 8) {
  throw new Error('Le mot de passe doit contenir au moins 8 caractères.')
}

const slugBase = schoolName
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '') || 'ecole-test'

const config = resolveDatabaseDriver(process.env)
const pglite = config.driver === 'pglite' ? openPgliteDatabase(config.dataDir) : null
const prisma = new PrismaClient({
  adapter: pglite
    ? new PrismaPGlite(pglite)
    : new PrismaPg({ connectionString: process.env.DATABASE_URL }),
})

async function main() {
  const starter = await ensureDefaultPlans(prisma)
  const passwordHash = await hashPassword(password)

  let authUser = await prisma.authUser.findUnique({ where: { email } })
  if (!authUser) {
    const user = await prisma.user.create({
      data: { firstName: 'Admin', lastName: 'Test' },
    })
    authUser = await prisma.authUser.create({
      data: {
        id: user.id,
        email,
        name: 'Admin Test',
        emailVerified: true,
        status: 'ACTIVE',
        mustChangePassword: false,
      },
    })
    await prisma.account.create({
      data: {
        userId: authUser.id,
        accountId: authUser.id,
        providerId: 'credential',
        password: passwordHash,
      },
    })
  } else {
    await prisma.account.updateMany({
      where: { userId: authUser.id, providerId: 'credential' },
      data: { password: passwordHash },
    })
  }

  let membership = await prisma.userSchool.findFirst({
    where: { userId: authUser.id, role: 'ADMIN' },
    include: { school: true },
  })
  if (!membership) {
    const org = await prisma.organization.upsert({
      where: { slug: `org-${slugBase}` },
      update: {},
      create: { name: `Organisation ${schoolName}`, slug: `org-${slugBase}` },
    })
    const school = await prisma.school.upsert({
      where: { slug: slugBase },
      update: {},
      create: {
        organizationId: org.id,
        name: schoolName,
        slug: slugBase,
        type: 'PRIVE',
        country: 'TG',
      },
    })
    const existingSub = await prisma.subscription.findFirst({ where: { schoolId: school.id } })
    if (!existingSub) {
      await prisma.subscription.create({
        data: {
          schoolId: school.id,
          planId: starter.id,
          status: 'ACTIVE',
          currentPeriodStart: new Date(),
        },
      })
    }
    await prisma.userSchool.upsert({
      where: { userId_schoolId_role: { userId: authUser.id, schoolId: school.id, role: 'ADMIN' } },
      update: { status: 'ACTIVE', isMain: true },
      create: {
        userId: authUser.id,
        schoolId: school.id,
        role: 'ADMIN',
        status: 'ACTIVE',
        isMain: true,
      },
    })
    membership = await prisma.userSchool.findFirst({
      where: { userId: authUser.id, role: 'ADMIN' },
      include: { school: true },
    })
  }

  console.log('✓ Compte de test prêt :', {
    driver: config.driver,
    email,
    userId: authUser.id,
    schoolId: membership?.schoolId,
    schoolName: membership?.school.name,
  })
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
    if (pglite) await pglite.close()
  })
