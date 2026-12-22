import { prisma } from '@/lib/prisma'

export async function getSchoolName(schoolId: string) {
  const school = await prisma.school.findFirst({
    where: { id: schoolId, deletedAt: null },
    select: { name: true },
  })
  return school?.name ?? null
}

export async function getSchoolIdentity(schoolId: string) {
  const school = await prisma.school.findFirst({
    where: { id: schoolId, deletedAt: null },
    select: { name: true, logo: true },
  })
  return school ?? null
}

export async function getSchoolTimezone(schoolId: string) {
  const school = await prisma.school.findFirstOrThrow({
    where: { id: schoolId, deletedAt: null },
    select: { timezone: true },
  })
  return school.timezone
}

/** En-tête établissement pour génération PDF hors ligne (bulletins & reçus, T3). */
export async function getSchoolHeaderForPdf(schoolId: string) {
  const school = await prisma.school.findFirst({
    where: { id: schoolId, deletedAt: null },
    select: { name: true, slug: true, country: true, logo: true, currency: true, settings: true },
  })
  if (!school) return null
  const settings = (school.settings && typeof school.settings === 'object' ? school.settings : {}) as Record<string, unknown>
  return {
    name: school.name,
    slug: school.slug,
    country: school.country,
    logo: school.logo,
    currency: school.currency,
    address: typeof settings.address === 'string' ? settings.address : null,
    phone: typeof settings.phone === 'string' ? settings.phone : null,
  }
}
