import { prisma } from '@/lib/prisma'

export async function getSchoolName(schoolId: string) {
  const school = await prisma.school.findFirst({
    where: { id: schoolId, deletedAt: null },
    select: { name: true },
  })
  return school?.name ?? null
}

export async function getSchoolTimezone(schoolId: string) {
  const school = await prisma.school.findFirstOrThrow({
    where: { id: schoolId, deletedAt: null },
    select: { timezone: true },
  })
  return school.timezone
}
