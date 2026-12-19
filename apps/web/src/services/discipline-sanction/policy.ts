// Règles pures pour les sanctions disciplinaires (alignées sur 70_communication.sql).

export function isValidSanctionDateRange(startDate?: Date | null, endDate?: Date | null): boolean {
  if (!startDate || !endDate) return true
  return endDate.getTime() >= startDate.getTime()
}
