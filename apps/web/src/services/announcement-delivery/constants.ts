import type { DeliveryChannel, DeliveryStatus } from '@/generated/prisma/client'

export const DELIVERY_CHANNELS = ['PUSH', 'SMS', 'EMAIL', 'IN_APP'] as const satisfies readonly DeliveryChannel[]
export const DELIVERY_STATUSES = ['PENDING', 'SENT', 'FAILED', 'READ'] as const satisfies readonly DeliveryStatus[]
