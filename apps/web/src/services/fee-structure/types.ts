export * from './generated.types'

export type CreateFeeStructureData = {
  academicYearId: string
  gradeLevelId?: string | null
  seriesId?: string | null
  name: string
  amount: number
}

export type UpdateFeeStructureData = Partial<Omit<CreateFeeStructureData, 'academicYearId'>>
