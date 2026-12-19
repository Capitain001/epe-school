// src/app/api/plans/route.ts
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    const plans = await prisma.plan.findMany({
      where: { isActive: true },
      orderBy: { priceMonthly: 'asc' },
      select: {
        code: true,
        name: true,
        priceMonthly: true,
        features: true,
      },
    })
    return Response.json({ plans })
  } catch (error) {
    console.error('Failed to load plans', error)
    return Response.json({ error: 'Impossible de charger les offres' }, { status: 503 })
  }
}
