// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types payment
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createPaymentInTx, cancelPayment, getPayments, getLastReceiptNumber } from './database'

export type CreatePaymentInTxDto = Awaited<ReturnType<typeof createPaymentInTx>>
export type CancelPaymentDto = Awaited<ReturnType<typeof cancelPayment>>
export type GetPaymentsDto = Awaited<ReturnType<typeof getPayments>>
export type GetLastReceiptNumberDto = Awaited<ReturnType<typeof getLastReceiptNumber>>
