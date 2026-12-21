import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { EMPTY_PAYLOAD_SHA256, encodeS3Path, signS3Request, toAmzDate } from '../src/lib/storage/sigv4.ts'

describe('T2b — signature SigV4 (S3 privé sans SDK)', () => {
  it('reproduit le vecteur officiel AWS « GET Object » (en-tête Range)', () => {
    const headers = signS3Request({
      method: 'GET',
      url: new URL('https://examplebucket.s3.amazonaws.com/test.txt'),
      payloadSha256: EMPTY_PAYLOAD_SHA256,
      accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
      secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      region: 'us-east-1',
      headers: { Range: 'bytes=0-9' },
      now: new Date('2013-05-24T00:00:00.000Z'),
    })
    assert.equal(
      headers.authorization,
      'AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, ' +
        'SignedHeaders=host;range;x-amz-content-sha256;x-amz-date, ' +
        'Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41',
    )
  })

  it('formate la date ISO 8601 de base', () => {
    assert.equal(toAmzDate(new Date('2013-05-24T00:00:00.000Z')), '20130524T000000Z')
  })

  it('encode les segments de chemin sans double encodage et garde les « / »', () => {
    assert.equal(encodeS3Path('/schools/a b/é.pdf'), '/schools/a%20b/%C3%A9.pdf')
    assert.equal(encodeS3Path('/a/b(1)*.pdf'), '/a/b%281%29%2A.pdf')
  })

  it('la signature change avec le corps et avec la date', () => {
    const base = {
      method: 'PUT' as const,
      url: new URL('https://s3.example.com/bucket/objet.pdf'),
      accessKeyId: 'AK',
      secretAccessKey: 'SK',
      region: 'auto',
    }
    const a = signS3Request({ ...base, payloadSha256: 'a'.repeat(64), now: new Date('2026-12-21T10:00:00Z') })
    const b = signS3Request({ ...base, payloadSha256: 'b'.repeat(64), now: new Date('2026-12-21T10:00:00Z') })
    const c = signS3Request({ ...base, payloadSha256: 'a'.repeat(64), now: new Date('2026-12-21T10:00:01Z') })
    assert.notEqual(a.authorization, b.authorization)
    assert.notEqual(a.authorization, c.authorization)
  })
})
