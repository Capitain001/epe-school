import 'server-only'
import { prisma } from '@/lib/prisma'
import { createOrganization } from '@/services/organization/server'
import { createSchool } from '@/services/school/server'
import { createSchoolUsage } from '@/services/school-usage/server'
import { activateUserSchool } from '@/services/user-school/server'
import { buildSchoolSlug } from '@/services/school/slug'
import { provisionSchool } from './provisionSchool'
import type { RegisterSchoolOutput } from '@/services/school/validation'
import type { AccountOutput } from '@/services/user/validation'
import { createAccount, rollbackCreatedAccount } from './createAccount'

export async function registerSchoolWithOwner(account: AccountOutput, school: RegisterSchoolOutput) {
  const created = await createAccount(account)
  if (!created) return { error: 'Un compte existe déjà avec cet email' }

  const { planCode, ...schoolData } = school

  try {
    const data = await prisma.$transaction(async (tx) => {
      const organization = await createOrganization(tx, schoolData.name)
      const createdSchool = await createSchool(tx, {
        ...schoolData,
        organizationId: organization.id,
        slug: buildSchoolSlug(schoolData.name, crypto.randomUUID().slice(0, 8)),
      })
      await createSchoolUsage(tx, createdSchool.id)
      await provisionSchool(tx, createdSchool.id, new Date(), planCode)
      await activateUserSchool(tx, {
        userId: created.userId, schoolId: createdSchool.id, role: 'ADMIN', isMain: true,
      })
      return { schoolId: createdSchool.id }
    })
    return { data }
  } catch (error) {
    await rollbackCreatedAccount(created) // évite un compte sans école
    throw error
  }
}
