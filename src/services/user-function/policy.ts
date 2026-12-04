export const PERSONNEL_ASSIGNABLE_FUNCTION_NAMES = [
  'Scolarité',
  'Caisse',
  'Comptabilité',
  'Surveillance',
] as const

export type PersonnelAssignableFunctionName =
  (typeof PERSONNEL_ASSIGNABLE_FUNCTION_NAMES)[number]

function isPersonnelAssignableFunctionName(
  value: unknown,
): value is PersonnelAssignableFunctionName {
  return (
    typeof value === 'string' &&
    (PERSONNEL_ASSIGNABLE_FUNCTION_NAMES as readonly string[]).includes(value)
  )
}

export function parsePersonnelAssignableFunctionNames(
  value: unknown,
): PersonnelAssignableFunctionName[] | null {
  if (!Array.isArray(value) || !value.every(isPersonnelAssignableFunctionName)) return null
  return [...new Set(value)]
}
