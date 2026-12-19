export * from './generated.types'

export type CreateStudentFeeData = {
  enrollmentId: string
  feeStructureId: string
  amountDue?: number
}

export type ApplyStudentFeeDiscountData = {
  discountPolicyId?: string | null
  discount?: number
  discountReason?: string | null
}
