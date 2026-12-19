import { prisma } from '@/lib/prisma'
import { readStorageLimit } from '@/services/document/files.policy'

/** Octets utilisés et limite du plan (null = illimité). Non caché : sert à contrôler une écriture. */
export async function getStorageUsage(schoolId: string) {
  const [usage, subscription] = await Promise.all([
    prisma.schoolUsage.findUnique({ where: { schoolId }, select: { usedStorage: true } }),
    // Limites lues sur Plan.features (jamais sur SchoolUsage) ; abonnement le plus récent de l'école.
    prisma.subscription.findFirst({ where: { schoolId }, orderBy: { createdAt: 'desc' }, select: { plan: { select: { features: true } } } }),
  ])
  return { used: Number(usage?.usedStorage ?? 0), limit: readStorageLimit(subscription?.plan.features) }
}

/** Compteurs de stockage enregistrés, toutes écoles (maintenance : comparaison avec la somme des documents actifs). */
export async function listRecordedStorageUsage() {
  const rows = await prisma.schoolUsage.findMany({ select: { schoolId: true, usedStorage: true } })
  return rows.map((row) => ({ schoolId: row.schoolId, usedStorage: Number(row.usedStorage) }))
}
