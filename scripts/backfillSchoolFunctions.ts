import 'dotenv/config'
import { PrismaClient } from '../src/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { provisionSchoolFunctions } from '../src/modules/registration/provisionSchool'

const connectionString = process.env.DATABASE_URL
if (!connectionString) throw new Error('DATABASE_URL is not configured')

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
})

async function main() {
  const schools = await prisma.school.findMany({
    where: { deletedAt: null },
    select: { id: true },
  })

  if (!process.argv.includes('--apply')) {
    console.log(`Dry run: ${schools.length} active schools would have system permissions synchronized.`)
    console.log('Run with --apply to replace permissions for existing system functions.')
    return
  }

  for (const school of schools) {
    await prisma.$transaction((tx) => provisionSchoolFunctions(tx, school.id))
  }
  console.log(`Synchronized system permissions for ${schools.length} active schools.`)
}

void main()
  .catch((error) => {
    console.error('School function backfill failed', error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
