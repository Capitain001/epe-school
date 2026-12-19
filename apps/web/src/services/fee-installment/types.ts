export * from './generated.types'

export type InstallmentItemData = {
  label: string
  dueDate: Date | string
  amount: number
}

export type SetFeeInstallmentsData = {
  studentFeeId: string
  installments: InstallmentItemData[]
}
