import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import { validateAnnouncementAudience } from '../policy'
import type { CreateAnnouncementOutput } from '../validation'

export async function createAnnouncement(
  data: CreateAnnouncementOutput & { schoolId: string; authorId: string },
) {
  const verdict = validateAnnouncementAudience(data)
  if (!verdict.ok) throw new AppError({ message: verdict.reason, code: ERROR_CODES.BAD_REQUEST })

  const record = await tryConstraint(
    prisma.announcement.create({
      data,
      select: { id: true, title: true, audience: true, classroomId: true, publishedAt: true },
    }),
  )

  await invalidateEvent('ANNOUNCEMENT_CREATED', data.schoolId)
  return record
}

export async function markAnnouncementPublishedInTx(
  tx: Prisma.TransactionClient,
  announcementId: string,
  schoolId: string,
) {
  return tryConstraint(
    tx.announcement.update({
      where: { id: announcementId, schoolId },
      data: { publishedAt: new Date() },
      select: { id: true, publishedAt: true },
    }),
  )
}
