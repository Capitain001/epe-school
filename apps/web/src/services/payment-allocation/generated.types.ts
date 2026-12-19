// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types payment-allocation
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createPaymentAllocationsInTx, transferPaymentAllocation } from './database'

export type CreatePaymentAllocationsInTxDto = Awaited<ReturnType<typeof createPaymentAllocationsInTx>>
export type TransferPaymentAllocationDto = Awaited<ReturnType<typeof transferPaymentAllocation>>
