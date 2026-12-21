import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildCloudObjectKey, planCloudObjectPurge, planFileUploads, verifyRestoredBytes } from '../src/services/document/replication.policy.ts'
import { createHash } from 'node:crypto'
import { parseS3Endpoint, s3Config, s3ObjectUrl } from '../src/lib/storage/s3.ts'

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

  it('trie avant la limite : jamais tentés d’abord, puis l’essai le plus ancien', () => {
    const state = (documentId: string, minutesAgo: number) => ({
      documentId, contentSha256: sha, replicatedAt: null, failures: 1, lastAttemptAt: new Date(now.getTime() - minutesAgo * 60_000),
    })
    const documents = [doc('recent'), doc('old'), doc('never')]
    const due = planFileUploads({ documents, states: [state('recent', 10), state('old', 60)], now, limit: 2 })
    assert.deepEqual(due.map((d) => d.id), ['never', 'old'])
  })

  it('accepte des octets restaurés conformes et refuse les autres', () => {
    const bytes = new TextEncoder().encode('bonjour')
    const real = createHash('sha256').update(bytes).digest('hex')
    assert.equal(verifyRestoredBytes(bytes, real), true)
    assert.equal(verifyRestoredBytes(new TextEncoder().encode('Bonjour'), real), false)
    assert.equal(verifyRestoredBytes(bytes, sha), false)
  })
})

describe('T2b — configuration S3', () => {
  const env = { S3_ENDPOINT: 'https://acct.r2.example.com/', S3_BUCKET: 'epe', S3_ACCESS_KEY_ID: 'AK', S3_SECRET_ACCESS_KEY: 'SK' }

  it('est absente (hub seul) sans variables complètes', () => {
    assert.equal(s3Config({}), null)
    assert.equal(s3Config({ ...env, S3_BUCKET: undefined }), null)
  })

  it('valide l’URL du stockage (https, ou http en local seulement, sans identifiants)', () => {
    assert.equal(parseS3Endpoint('https://acct.r2.example.com/'), 'https://acct.r2.example.com')
    assert.equal(parseS3Endpoint('http://localhost:9000'), 'http://localhost:9000')
    assert.equal(parseS3Endpoint('http://stockage.example.com'), null)
    assert.equal(parseS3Endpoint('https://user:pass@example.com'), null)
    assert.equal(parseS3Endpoint('https://example.com/?x=1'), null)
    assert.equal(parseS3Endpoint('pas une url'), null)
    assert.equal(s3Config({ ...env, S3_ENDPOINT: 'http://stockage.example.com' }), null)
    assert.equal(s3Config({ ...env, S3_BUCKET: '../x' }), null)
  })

  it('construit l’URL en adressage par chemin (défaut) ou par sous-domaine', () => {
    const cfg = s3Config(env)!
    assert.equal(cfg.region, 'auto')
    assert.equal(s3ObjectUrl(cfg, 'schools/x/documents/y').href, 'https://acct.r2.example.com/epe/schools/x/documents/y')
    const virtual = s3Config({ ...env, S3_PATH_STYLE: 'false' })!
    assert.equal(s3ObjectUrl(virtual, 'k').href, 'https://epe.acct.r2.example.com/k')
  })
})

describe('T2b — purge des objets cloud', () => {
  const old = new Date('2026-10-01T00:00:00Z')
  const cutoff = new Date('2026-11-21T00:00:00Z')
  const row = (id: string, extra: Partial<{ schoolId: string; contentSha256: string; deletedAt: Date | null }> = {}) => ({ id, schoolId: school, contentSha256: sha, deletedAt: old as Date | null, ...extra })
  const state = (documentId: string, extra: Partial<{ replicatedAt: Date | null; contentSha256: string }> = {}) => ({ schoolId: school, documentId, contentSha256: sha, replicatedAt: now as Date | null, ...extra })

  it('supprime l’objet d’un contenu dont tous les documents sont supprimés hors rétention', () => {
    const plan = planCloudObjectPurge({ documents: [row('d1'), row('d2')], states: [state('d1'), state('d2')], deletedBefore: cutoff })
    assert.deepEqual(plan, [{ schoolId: school, contentSha256: sha, key: `schools/${school}/documents/${sha}`, deleteObject: true, documentIds: ['d1', 'd2'] }])
  })

  it('garde l’objet tant qu’un document de même empreinte est actif', () => {
    assert.deepEqual(planCloudObjectPurge({ documents: [row('d1'), row('d2', { deletedAt: null })], states: [state('d1'), state('d2')], deletedBefore: cutoff }), [])
  })

  it('garde l’objet tant qu’un document de même empreinte est supprimé depuis peu', () => {
    const recent = new Date('2026-12-01T00:00:00Z')
    assert.deepEqual(planCloudObjectPurge({ documents: [row('d1'), row('d2', { deletedAt: recent })], states: [state('d1')], deletedBefore: cutoff }), [])
  })

  it('une même empreinte dans une autre école est un autre objet : elle ne retient pas celui-ci', () => {
    const other = '1b3c1c2e-5d6f-4a1b-8c9d-1e2f3a4b5c6d'
    const plan = planCloudObjectPurge({ documents: [row('d1'), row('x1', { schoolId: other, deletedAt: null })], states: [state('d1')], deletedBefore: cutoff })
    assert.equal(plan.length, 1)
    assert.equal(plan[0].schoolId, school)
  })

  it('aucune copie réussie : pas d’objet à supprimer, seulement l’état à nettoyer', () => {
    const plan = planCloudObjectPurge({ documents: [row('d1')], states: [state('d1', { replicatedAt: null })], deletedBefore: cutoff })
    assert.equal(plan[0].deleteObject, false)
    assert.deepEqual(plan[0].documentIds, ['d1'])
  })

  it('sans état (déjà purgé ou jamais copié) : rien à faire — rejouable', () => {
    assert.deepEqual(planCloudObjectPurge({ documents: [row('d1')], states: [], deletedBefore: cutoff }), [])
  })
})
