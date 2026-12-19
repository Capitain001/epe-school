import { describe, expect, test } from 'bun:test'
import * as ed from '@noble/ed25519'
import {
  buildHubChallengeMessage,
  challengeHubAtUrl,
  isLocalHubHost,
  isLocalHubUrl,
  reconnectHubById,
} from './hubTrust.ts'

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

describe('T1c — garde IP locale (D14)', () => {
  test('accepte uniquement les réseaux privés, loopback et .local', () => {
    expect(isLocalHubHost('127.0.0.1')).toBe(true)
    expect(isLocalHubHost('localhost')).toBe(true)
    expect(isLocalHubHost('10.0.0.5')).toBe(true)
    expect(isLocalHubHost('172.16.4.2')).toBe(true)
    expect(isLocalHubHost('172.31.255.1')).toBe(true)
    expect(isLocalHubHost('192.168.1.42')).toBe(true)
    expect(isLocalHubHost('169.254.10.20')).toBe(true)
    expect(isLocalHubHost('ecole-hub.local')).toBe(true)

    expect(isLocalHubHost('172.15.0.1')).toBe(false)
    expect(isLocalHubHost('172.32.0.1')).toBe(false)
    expect(isLocalHubHost('8.8.8.8')).toBe(false)
    expect(isLocalHubHost('evil.example.com')).toBe(false)
    expect(isLocalHubUrl('https://evil.example.com:3000')).toBe(false)
    expect(isLocalHubUrl('http://192.168.1.42:3478')).toBe(true)
  })
})

describe('T1c — défi Ed25519 & reconnexion hub_id (D13, D14)', () => {
  test('valide un hub authentique après changement d’IP et rejette un faux hub usurpant le hub_id', async () => {
    const priv = ed.utils.randomSecretKey()
    const pub = await ed.getPublicKeyAsync(priv)
    const pubHex = bytesToHex(pub)
    const fakePriv = ed.utils.randomSecretKey()
    const hubId = 'hub-ecole-01'

    const mockFetch: typeof fetch = (async (input: string | URL | Request) => {
      const url = new URL(String(input))
      const nonce = url.searchParams.get('nonce')!
      const msg = new TextEncoder().encode(buildHubChallengeMessage(hubId, nonce))

      // Faux hub sur 192.168.1.99 : signe avec une mauvaise clé
      if (url.hostname === '192.168.1.99') {
        const fakeSig = await ed.signAsync(msg, fakePriv)
        return Response.json({
          hubId,
          publicKeyHex: pubHex,
          nonce,
          signatureHex: bytesToHex(fakeSig),
        })
      }

      // Vrai hub sur sa nouvelle IP 192.168.1.55
      const realSig = await ed.signAsync(msg, priv)
      return Response.json({
        hubId,
        publicKeyHex: pubHex,
        nonce,
        signatureHex: bytesToHex(realSig),
      })
    }) as typeof fetch

    // 1. Faux hub rejeté
    const spoofed = await challengeHubAtUrl({
      candidateUrl: 'http://192.168.1.99:3478',
      expectedHubId: hubId,
      expectedPublicKeyHex: pubHex,
      fetch: mockFetch,
    })
    expect(spoofed.ok).toBe(false)

    // 2. Reconnexion ignore le faux hub et retrouve le vrai sur sa nouvelle IP
    const reconnected = await reconnectHubById({
      expectedHubId: hubId,
      expectedPublicKeyHex: pubHex,
      getDiscoveredHubs: async () => [
        { host: '192.168.1.99', port: 3478, name: 'Faux Hub', hub: hubId },
        { host: '192.168.1.55', port: 3478, name: 'Vrai Hub', hub: hubId },
      ],
      fetch: mockFetch,
      timeoutMs: 500,
      pollIntervalMs: 50,
    })
    expect(reconnected).toBe('http://192.168.1.55:3478')
  })
})
