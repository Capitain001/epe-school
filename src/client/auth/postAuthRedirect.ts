export const POST_AUTH_PATH = '/dashboard'

const CONTROL_CHARACTERS = /[\u0000-\u001F\u007F]/

export function resolveSafeNextPath(value: string | null) {
  if (
    !value ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    CONTROL_CHARACTERS.test(value)
  ) {
    return POST_AUTH_PATH
  }
  return value
}

export function buildLoginUrl(nextPath: string) {
  return `/login?next=${encodeURIComponent(resolveSafeNextPath(nextPath))}`
}
