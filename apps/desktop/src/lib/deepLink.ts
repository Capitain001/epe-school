// Parsing pur des deep-links d'authentification (`epe-school://auth?code=...`).

export function buildDesktopSignupUrl(hubUrl: string): string {
  const base = hubUrl.replace(/\/+$/, '')
  return `${base}/register?source=desktop`
}

export function extractDeepLinkAuthCode(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl)
    if (parsed.protocol !== 'epe-school:') return null
    const host = parsed.hostname || parsed.pathname.replace(/^\/+/, '')
    if (host !== 'auth') return null
    const code = parsed.searchParams.get('code')?.trim() ?? ''
    return /^[a-f0-9]{64}$/.test(code) ? code : null
  } catch {
    return null
  }
}
