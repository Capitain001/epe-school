import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  evaluatePullWindow,
  parsePullQueryParams,
  projectChangeToWire,
  SYNC_PULL_DEFAULT_LIMIT,
  SYNC_PULL_MAX_LIMIT,
} from '../src/modules/sync/pullPolicy.ts'

describe('T1a — parsePullQueryParams', () => {
  it('applique les valeurs par défaut (since=0, limit=500) et valide les bornes', () => {
    assert.deepEqual(parsePullQueryParams(null, null), {
      ok: true,
      value: { since: 0, limit: SYNC_PULL_DEFAULT_LIMIT },
    })
    assert.deepEqual(parsePullQueryParams('42', String(SYNC_PULL_MAX_LIMIT)), {
      ok: true,
      value: { since: 42, limit: SYNC_PULL_MAX_LIMIT },
    })
    assert.equal(parsePullQueryParams('-1', null).ok, false)
    assert.equal(parsePullQueryParams('abc', null).ok, false)
    assert.equal(parsePullQueryParams('0', '0').ok, false)
    assert.equal(parsePullQueryParams('0', String(SYNC_PULL_MAX_LIMIT + 1)).ok, false)
  })
})

describe('T1a — evaluatePullWindow (hasMore & RESET)', () => {
  it('déclenche RESET si since > lastSeq (hub recréé)', () => {
    const res = evaluatePullWindow({ since: 50, lastSeq: 12, rows: [], limit: 500 })
    assert.deepEqual(res, { reset: true, page: [], nextSeq: 0, hasMore: false })
  })

  it('pagine correctement quand rows.length > limit (hasMore = true)', () => {
    const rows = [
      { seq: BigInt(11), id: 'a' },
      { seq: BigInt(12), id: 'b' },
      { seq: BigInt(13), id: 'c' },
    ]
    const res = evaluatePullWindow({ since: 10, lastSeq: 20, rows, limit: 2 })
    assert.equal(res.reset, false)
    assert.equal(res.hasMore, true)
    assert.equal(res.page.length, 2)
    assert.equal(res.nextSeq, 12)
  })

  it('avance nextSeq à lastSeq sur la dernière page (hasMore = false)', () => {
    const rows = [{ seq: BigInt(13), id: 'c' }]
    const res = evaluatePullWindow({ since: 12, lastSeq: 15, rows, limit: 2 })
    assert.equal(res.reset, false)
    assert.equal(res.hasMore, false)
    assert.equal(res.nextSeq, 15)
  })
})

describe('T1a — projectChangeToWire (D5 REMOVE)', () => {
  it('émet REMOVE sur DELETE ou projection null (hors périmètre acteur)', () => {
    assert.deepEqual(projectChangeToWire('TimetableSlot', 's1', 'DELETE', { id: 's1' }), {
      entity: 'TimetableSlot',
      id: 's1',
      op: 'REMOVE',
    })
    assert.deepEqual(projectChangeToWire('TimetableSlot', 's1', 'UPSERT', null), {
      entity: 'TimetableSlot',
      id: 's1',
      op: 'REMOVE',
    })
    assert.deepEqual(projectChangeToWire('TimetableSlot', 's1', 'UPSERT', { id: 's1' }), {
      entity: 'TimetableSlot',
      id: 's1',
      op: 'UPSERT',
      data: { id: 's1' },
    })
  })
})
