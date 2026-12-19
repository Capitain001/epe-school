// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types payment-transaction
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { recordPaymentTransaction, markTransactionMatchedInTx, purgeOldTransactionPayloads, getPaymentTransactions, findPaymentTransactionForReconcile } from './database'

export type RecordPaymentTransactionDto = Awaited<ReturnType<typeof recordPaymentTransaction>>
export type MarkTransactionMatchedInTxDto = Awaited<ReturnType<typeof markTransactionMatchedInTx>>
export type PurgeOldTransactionPayloadsDto = Awaited<ReturnType<typeof purgeOldTransactionPayloads>>
export type GetPaymentTransactionsDto = Awaited<ReturnType<typeof getPaymentTransactions>>
export type FindPaymentTransactionForReconcileDto = Awaited<ReturnType<typeof findPaymentTransactionForReconcile>>
