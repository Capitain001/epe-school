import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildCloudObjectKey, planFileUploads, verifyRestoredBytes } from '../src/services/document/replication.policy.ts'
import { s3Config, s3ObjectUrl } from '../src/lib/storage/s3.ts'

const school = '0b3c1c2e-5d6f-4a1b-8c9d-1e2f3a4b5c6d'
const sha = 'a'.repeat(64)
const now = new Date('2026-12-21T10:00:00Z')
const doc = (id: string, extra: Partial<{ contentSha256: string; deletedAt: Date | null }> = {}) => ({ id, contentSha256: sha, deletedAt: null, ...extra })

describe('T2b — copie cloud des pièces jointes', () => {
  it('adresse le contenu par empreinte, sous un préfixe par école', () => {
    assert.equal(buildCloudObjectKey(school, sha), `schools/${school}/documents/${sha}`)
    assert.equal(buildCloudObjectKey('../x', sha), null)
    assert.equal(buildCloudObjectKey(school, 'ABC'), null)
  })

  it('n’envoie ni les documents supprimés ni ceux déjà copiés avec la même empreinte', () => {
    const states = [{ documentId: 'd2', contentSha256: sha, replicatedAt: now, failures: 0, lastAttemptAt: now }]
    const due = planFileUploads({ documents: [doc('d1'), doc('d2'), doc('d3', { deletedAt: now })], states, now, limit: 10 })
    assert.deepEqual(due.map((d) => d.id), ['d1'])
  })

  it('renvoie un document copié avec une autre empreinte', () => {
    const states = [{ documentId: 'd1', contentSha256: 'b'.repeat(64), replicatedAt: now, failures: 0, lastAttemptAt: now }]
    assert.equal(planFileUploads({ documents: [doc('d1')], states, now, limit: 10 }).length, 1)
  })

  it('respecte le backoff après échec (1 s, 2 s, 4 s…) puis reprend', () => {
    const states = [{ documentId: 'd1', contentSha256: sha, replicatedAt: null, failures: 3, lastAttemptAt: new Date(now.getTime() - 3_000) }]
    assert.equal(planFileUploads({ documents: [doc('d1')], states, now, limit: 10 }).length, 0) // 3 s < 4 s
    assert.equal(planFileUploads({ documents: [doc('d1')], states, now: new Date(now.getTime() + 2_000), limit: 10 }).length, 1)
  })

  it('borne la taille du lot', () => {
    const documents = Array.from({ length: 5 }, (_, i) => doc(`d${i}`))
    assert.equal(planFileUploads({ documents, states: [], now, limit: 2 }).length, 2)
  })

  it('refuse des octets restaurés qui ne correspondent pas à l’empreinte', () => {
    const bytes = new TextEncoder().encode('bonjour')
    const real = 'ed2d4e3cb4e1b0a1e6f4c9b8a3d7d1a5'.padEnd(64, '0')
    assert.equal(verifyRestoredBytes(bytes, real), false)
  })
})

describe('T2b — configuration S3', () => {
  const env = { S3_ENDPOINT: 'https://acct.r2.example.com/', S3_BUCKET: 'epe', S3_ACCESS_KEY_ID: 'AK', S3_SECRET_ACCESS_KEY: 'SK' }

  it('est absente (hub seul) sans variables complètes', () => {
    assert.equal(s3Config({}), null)
    assert.equal(s3Config({ ...env, S3_BUCKET: undefined }), null)
  })

  it('construit l’URL en adressage par chemin (défaut) ou par sous-domaine', () => {
    const cfg = s3Config(env)!
    assert.equal(cfg.region, 'auto')
    assert.equal(s3ObjectUrl(cfg, 'schools/x/documents/y').href, 'https://acct.r2.example.com/epe/schools/x/documents/y')
    const virtual = s3Config({ ...env, S3_PATH_STYLE: 'false' })!
    assert.equal(s3ObjectUrl(virtual, 'k').href, 'https://epe.acct.r2.example.com/k')
  })
})
