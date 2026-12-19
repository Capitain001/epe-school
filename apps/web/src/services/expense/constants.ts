export const EXPENSE_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'PAID'] as const
export type ExpenseStatusValue = (typeof EXPENSE_STATUSES)[number]

export const EXPENSE_PAYMENT_METHODS = ['CASH', 'MOBILE_MONEY', 'BANK_TRANSFER', 'CHECK'] as const
export type ExpensePaymentMethodValue = (typeof EXPENSE_PAYMENT_METHODS)[number]

export const EXPENSE_LIMITS = {
  DEFAULT_LIST_LIMIT: 100,
  MAX_LIST_LIMIT: 300,
  MAX_DESCRIPTION_LENGTH: 400,
  MAX_REASON_LENGTH: 400,
} as const
