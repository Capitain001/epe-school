import { prisma } from '@/lib/prisma'
import { invalidateEvent } from '@/cache/server/graph'
import { tryConstraint } from '@/utils/server/prisma'
import type { CreateSeriesOutput, UpdateSeriesOutput } from '../validation'

const seriesSelect = {
  id: true,
  name: true,
  description: true,
} as const

export async function createSeries(data: CreateSeriesOutput & { schoolId: string }) {
  const series = await tryConstraint(
    prisma.series.create({ data, select: seriesSelect }),
  )

  await invalidateEvent('SERIES_CREATED', data.schoolId)
  return series
}

export async function updateSeries(seriesId: string, schoolId: string, data: UpdateSeriesOutput['data']) {
  const series = await tryConstraint(
    prisma.series.update({
      where: { id: seriesId, schoolId },
      data,
      select: seriesSelect,
    }),
  )

  await invalidateEvent('SERIES_UPDATED', schoolId, seriesId)
  return series
}

export async function deleteSeries(seriesId: string, schoolId: string) {
  await tryConstraint(
    prisma.series.delete({ where: { id: seriesId, schoolId }, select: { id: true } }),
  )

  await invalidateEvent('SERIES_DELETED', schoolId, seriesId)
  return { id: seriesId }
}
