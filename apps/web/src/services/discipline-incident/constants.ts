import type { IncidentSeverity } from '@/generated/prisma/client'

export const INCIDENT_SEVERITIES = [
  'MINOR',
  'MAJOR',
  'CRITICAL',
] as const satisfies readonly IncidentSeverity[]

export const INCIDENT_SEVERITY_LABELS: Record<IncidentSeverity, string> = {
  MINOR: 'Mineur',
  MAJOR: 'Majeur',
  CRITICAL: 'Grave',
}
