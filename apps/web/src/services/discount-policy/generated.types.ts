// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types discount-policy
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createDiscountPolicy, updateDiscountPolicy, removeDiscountPolicy, getDiscountPolicies, findActiveDiscountPolicy } from './database'

export type CreateDiscountPolicyDto = Awaited<ReturnType<typeof createDiscountPolicy>>
export type UpdateDiscountPolicyDto = Awaited<ReturnType<typeof updateDiscountPolicy>>
export type RemoveDiscountPolicyDto = Awaited<ReturnType<typeof removeDiscountPolicy>>
export type GetDiscountPoliciesDto = Awaited<ReturnType<typeof getDiscountPolicies>>
export type FindActiveDiscountPolicyDto = Awaited<ReturnType<typeof findActiveDiscountPolicy>>
