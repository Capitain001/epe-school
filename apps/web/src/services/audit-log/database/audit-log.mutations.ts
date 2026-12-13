import { prisma } from '@/lib/prisma'
import type { Prisma } from '@/generated/prisma/client'

/** Fire-and-forget : n'échoue jamais vers l'appelant. */
export function logAuditAsync(data: Prisma.AuditLogUncheckedCreateInput) {
  void prisma.auditLog.create({ data }).catch((error) => console.error('audit', error))
}
