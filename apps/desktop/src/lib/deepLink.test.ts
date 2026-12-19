import { describe, expect, it } from 'bun:test'
import { buildDesktopSignupUrl, extractDeepLinkAuthCode } from './deepLink'

describe('deepLink', () => {
  it('construit l’URL d’inscription web avec source=desktop', () => {
    expect(buildDesktopSignupUrl('http://127.0.0.1:3210')).toBe('http://127.0.0.1:3210/register?source=desktop')
    expect(buildDesktopSignupUrl('https://school.example.com/')).toBe('https://school.example.com/register?source=desktop')
  })

  it('extrait un code hex 64 caractères valide', () => {
    const code = 'a'.repeat(64)
    expect(extractDeepLinkAuthCode(`epe-school://auth?code=${code}`)).toBe(code)
  })

  it('rejette les schémas, chemins ou codes invalides', () => {
    const code = 'b'.repeat(64)
    expect(extractDeepLinkAuthCode(`https://example.com/auth?code=${code}`)).toBeNull()
    expect(extractDeepLinkAuthCode(`epe-school://other?code=${code}`)).toBeNull()
    expect(extractDeepLinkAuthCode('epe-school://auth?code=trop-court')).toBeNull()
    expect(extractDeepLinkAuthCode('pas-une-url')).toBeNull()
  })
})
