import { describe, expect, test } from 'bun:test'
import {
  buildCloudLinkPath,
  describeCloudLinkStatus,
  formatEnrollmentCodeInput,
  validateEnrollmentCodeInput,
  type CloudLinkStatus,
} from './cloudLinkView'

const baseStatus: CloudLinkStatus = {
  configured: true,
  cloudUrl: 'https://cloud.epe.tg',
  hubId: 'hub-1',
  shortCode: 'ABCD-1234-EF56-7890',
  linked: true,
  lastReplicatedSeq: 42,
  lastAckAt: '2026-12-21T16:30:00.000Z',
  authPaused: false,
  failures: 0,
  lastError: null,
}

describe('cloudLinkView — règles pures du lien hub → cloud', () => {
  test('construit le chemin sans double slash', () => {
    expect(buildCloudLinkPath('http://127.0.0.1:3210/')).toBe('http://127.0.0.1:3210/api/hub/cloud-link')
    expect(buildCloudLinkPath('http://127.0.0.1:3210')).toBe('http://127.0.0.1:3210/api/hub/cloud-link')
  })

  test('formate et valide le code d’enrôlement', () => {
    expect(formatEnrollmentCodeInput('abcd 1234 efgh 5678')).toBe('ABCD-1234-EFGH-5678')
    expect(formatEnrollmentCodeInput('ab-cd-12-34-56-78-90-12-99')).toBe('ABCD-1234-5678-9012')
    expect(validateEnrollmentCodeInput('')).not.toBeNull()
    expect(validateEnrollmentCodeInput('ABC')).not.toBeNull()
    expect(validateEnrollmentCodeInput('ABCD-1234-EFGH-5678')).toBeNull()
  })

  test('décrit tous les états du lien cloud sans ambiguïté', () => {
    expect(describeCloudLinkStatus({ ...baseStatus, configured: false }).tone).toBe('neutral')
    expect(describeCloudLinkStatus({ ...baseStatus, authPaused: true }).tone).toBe('danger')
    expect(describeCloudLinkStatus({ ...baseStatus, linked: false }).tone).toBe('warning')
    expect(describeCloudLinkStatus({ ...baseStatus, failures: 2, lastError: 'Timeout' }).tone).toBe('warning')
    expect(describeCloudLinkStatus({ ...baseStatus, lastAckAt: null }).tone).toBe('accent')
    expect(describeCloudLinkStatus(baseStatus).tone).toBe('success')
  })
})
