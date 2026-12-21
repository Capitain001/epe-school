import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { describe, it } from 'node:test'
import { REPLICATION_SYNC_ENTITIES, TEACHER_SYNC_ENTITIES } from '../src/modules/sync/pullPolicy.ts'
import {
  buildResetDeletionOrder,
  entitiesForTier,
  FULL_REPLICATION_ENTITIES,
  isFullReplicationEntity,
  REPLICATION_ENTITY_REGISTRY,
  validateReplicationRegistry,
} from '../src/modules/sync/replicationRegistry.ts'
import {
  chooseDeliveryStrategy,
  deserializeReplicationRow,
  orderChangesForApply,
  serializeReplicationRow,
  shouldRedrainParentTiers,
} from '../src/modules/sync/replicationBatchPolicy.ts'
import {
  buildHubEnrollMessage,
  checkEnrollmentCodeRecord,
  generateEnrollmentCode,
  hashEnrollmentCode,
  HUB_AUTH_MAX_SKEW_MS,
  normalizeEnrollmentCode,
  parseCloudUrl,
  sha256Hex,
  signHubReplicateRequest,
  verifyHubReplicateRequest,
} from '../src/modules/sync/hubAuthPolicy.ts'
import { computeSchoolMetricsSnapshot } from '../src/modules/sync/schoolMetricsPolicy.ts'

const schoolA = '0b3c1c2e-5d6f-4a1b-8c9d-1e2f3a4b5c6d'
const schoolB = '1b3c1c2e-5d6f-4a1b-8c9d-1e2f3a4b5c6d'
const id1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const id2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

describe('T1d-suite Lot 1 — registre des entités répliquées (§2 & §5)', () => {
  it('valide l’intégrité du DAG : 20 entités, parents strictement de niveau inférieur, colonnes cohérentes', () => {
    assert.equal(FULL_REPLICATION_ENTITIES.length, 20)
    assert.deepEqual(validateReplicationRegistry(), [])
  })

  it('couvre toutes les entités déjà journalisées (TEACHER_SYNC_ENTITIES + Document)', () => {
    for (const entity of TEACHER_SYNC_ENTITIES) {
      assert.equal(isFullReplicationEntity(entity), true, `${entity} manquante du registre`)
    }
    for (const entity of REPLICATION_SYNC_ENTITIES) {
      assert.equal(isFullReplicationEntity(entity), true, `${entity} manquante du registre`)
    }
  })

  it('exclut Organization, School, UserSchool, auth.* et les tables finance du registre', () => {
    for (const forbidden of ['Organization', 'School', 'UserSchool', 'AuthUser', 'Session', 'Payment', 'StudentFee', 'Expense']) {
      assert.equal(isFullReplicationEntity(forbidden), false)
    }
    assert.equal((REPLICATION_ENTITY_REGISTRY.User.columns as readonly string[]).includes('settings'), false)
  })

  it('ordonne le RESET du niveau 5 au niveau 1 sans jamais inclure User ni UserSchool', () => {
    const order = buildResetDeletionOrder()
    assert.equal(order.length, 19)
    assert.equal(order.includes('User'), false)
    assert.equal(isFullReplicationEntity('UserSchool'), false)

    for (let i = 1; i < order.length; i += 1) {
      const prevTier = REPLICATION_ENTITY_REGISTRY[order[i - 1]!].tier
      const currTier = REPLICATION_ENTITY_REGISTRY[order[i]!].tier
      assert.ok(prevTier >= currTier, `ordre RESET invalide entre ${order[i - 1]} (${prevTier}) et ${order[i]} (${currTier})`)
    }
    assert.deepEqual(entitiesForTier(3), ['Classroom'])
  })
})

describe('T1d-suite Lot 1 — sérialisation, niveaux et contraintes SQL (§3)', () => {
  it('sérialise uniquement la liste blanche sans perte (Date, BigInt, Decimal) et écarte les champs hors liste', () => {
    const now = new Date('2026-12-21T10:00:00.000Z')
    const serialized = serializeReplicationRow('User', {
      id: id1,
      firstName: 'Afi',
      lastName: 'Mensah',
      sex: 'FEMALE',
      dateOfBirth: new Date('2012-03-14T00:00:00.000Z'),
      birthPlace: 'Lomé',
      nationality: 'TG',
      avatarUrl: null,
      settings: { theme: 'dark' }, // hors liste blanche
      passwordHash: 'secret', // hors liste blanche
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    })
    assert.equal('settings' in serialized, false)
    assert.equal('passwordHash' in serialized, false)
    assert.equal(serialized.dateOfBirth, '2012-03-14T00:00:00.000Z')
    assert.equal(serialized.createdAt, now.toISOString())

    const gradeRow = serializeReplicationRow('Grade', {
      id: id1,
      schoolId: schoolA,
      evaluationId: id2,
      enrollmentId: id2,
      score: { toFixed: () => '15.50', toString: () => '15.50' },
      status: 'GRADED',
      remark: null,
      createdAt: now,
      updatedAt: now,
    })
    assert.equal(gradeRow.score, '15.50')
  })

  it('désérialise avec validation stricte : dates restaurées, colonne inconnue ou autre école refusées', () => {
    const nowIso = '2026-12-21T10:00:00.000Z'
    const valid = {
      id: id1,
      schoolId: schoolA,
      name: 'Salle 101',
      capacity: 40,
      createdAt: nowIso,
      updatedAt: nowIso,
    }
    const ok = deserializeReplicationRow('Room', schoolA, id1, valid)
    assert.equal(ok.ok, true)
    if (ok.ok) {
      assert.ok(ok.data.createdAt instanceof Date)
      assert.equal(ok.data.createdAt.toISOString(), nowIso)
    }

    assert.equal(deserializeReplicationRow('Room', schoolB, id1, valid).ok, false)
    assert.equal(deserializeReplicationRow('Room', schoolA, id2, valid).ok, false)
    assert.equal(deserializeReplicationRow('Room', schoolA, id1, { ...valid, secret: 'x' }).ok, false)
    assert.equal(deserializeReplicationRow('Room', schoolA, id1, { ...valid, createdAt: 'pas-une-date' }).ok, false)
  })

  it('choisit SINGLE_SNAPSHOT ≤ batchSize et TIERED_CATCHUP au-delà, et détecte le re-drainage parent', () => {
    assert.equal(chooseDeliveryStrategy({ totalPendingCount: 500, batchSize: 500 }), 'SINGLE_SNAPSHOT')
    assert.equal(chooseDeliveryStrategy({ totalPendingCount: 501, batchSize: 500 }), 'TIERED_CATCHUP')

    assert.equal(shouldRedrainParentTiers({ currentTier: 1, hubLastSeqBeforeTier: 10, hubLastSeqNow: 15 }), false)
    assert.equal(shouldRedrainParentTiers({ currentTier: 2, hubLastSeqBeforeTier: 10, hubLastSeqNow: 10 }), false)
    assert.equal(shouldRedrainParentTiers({ currentTier: 4, hubLastSeqBeforeTier: 10, hubLastSeqNow: 11 }), true)
  })

  it('ordonne upserts 1→5 (AcademicYear isCurrent=false avant true), hardDeletes 5→1, et détecte les transitions SQL', () => {
    const plan = orderChangesForApply([
      { entity: 'Grade', id: id1, op: 'UPSERT', data: { id: id1 } },
      { entity: 'AcademicYear', id: id2, op: 'UPSERT', data: { id: id2, isCurrent: true } },
      { entity: 'Enrollment', id: id1, op: 'UPSERT', data: { id: id1 } },
      { entity: 'AcademicYear', id: id1, op: 'UPSERT', data: { id: id1, isCurrent: false } },
      { entity: 'Term', id: id1, op: 'UPSERT', data: { id: id1 } },
      { entity: 'TimePeriod', id: id1, op: 'UPSERT', data: { id: id1 } },
      { entity: 'TimePeriod', id: id2, op: 'UPSERT', data: { id: id2 } },
      { entity: 'User', id: id1, op: 'UPSERT', data: { id: id1 } },
      { entity: 'AcademicYear', id: id1, op: 'REMOVE' },
      { entity: 'Attendance', id: id1, op: 'REMOVE' },
      { entity: 'ClassSubject', id: id1, op: 'REMOVE' },
      { entity: 'Document', id: id1, op: 'REMOVE' }, // soft-delete : ignoré des hardDeletes
    ])

    const upsertTiers = plan.upserts.map((u) => REPLICATION_ENTITY_REGISTRY[u.entity].tier)
    for (let i = 1; i < upsertTiers.length; i += 1) {
      assert.ok(upsertTiers[i - 1]! <= upsertTiers[i]!)
    }

    const years = plan.upserts.filter((u) => u.entity === 'AcademicYear')
    assert.deepEqual(years.map((y) => y.data.isCurrent), [false, true])

    assert.deepEqual(plan.hardDeletes.map((d) => d.entity), ['Attendance', 'ClassSubject', 'AcademicYear'])
    assert.equal(plan.transitions.hasAcademicYearCurrentSwitch, true)
    assert.equal(plan.transitions.hasAcademicYearAndTermDates, true)
    assert.equal(plan.transitions.hasMultipleTimePeriodUpdates, true)
  })
})

describe('T1d-suite Lot 1 — authentification Ed25519, EPE_CLOUD_URL et codes jetables (§4)', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
  const spki = publicKey.export({ type: 'spki', format: 'der' })
  const publicKeyHex = spki.subarray(spki.length - 32).toString('hex')

  it('valide EPE_CLOUD_URL (https, ou http localhost seulement, sans identifiants ni requête)', () => {
    assert.equal(parseCloudUrl('https://cloud.epe.example.com/'), 'https://cloud.epe.example.com')
    assert.equal(parseCloudUrl('http://localhost:3000/'), 'http://localhost:3000')
    assert.equal(parseCloudUrl('http://127.0.0.1:3210'), 'http://127.0.0.1:3210')
    assert.equal(parseCloudUrl('http://cloud.epe.example.com'), null)
    assert.equal(parseCloudUrl('https://user:pass@cloud.epe.example.com'), null)
    assert.equal(parseCloudUrl('https://cloud.epe.example.com?x=1'), null)
    assert.equal(parseCloudUrl(undefined), null)
  })

  it('signe et vérifie une requête Ed25519, et rejette corps altéré, école différente, horodatage périmé ou mauvais préfixe', () => {
    const nowMs = Date.parse('2026-12-21T16:00:00.000Z')
    const body = JSON.stringify({ batchId: id1, changes: [] })
    const headers = signHubReplicateRequest({
      hubId: 'hub-abc',
      schoolId: schoolA,
      timestampMs: nowMs,
      body,
      privateKeyPem,
    })

    assert.deepEqual(
      verifyHubReplicateRequest({
        hubId: headers['x-hub-id'],
        schoolId: schoolA,
        timestampRaw: headers['x-hub-timestamp'],
        signatureHex: headers['x-hub-signature'],
        body,
        publicKeyHex,
        nowMs: nowMs + 60_000,
      }),
      { ok: true, timestampMs: nowMs },
    )

    // Corps altéré
    assert.deepEqual(
      verifyHubReplicateRequest({
        hubId: headers['x-hub-id'],
        schoolId: schoolA,
        timestampRaw: headers['x-hub-timestamp'],
        signatureHex: headers['x-hub-signature'],
        body: body + ' ',
        publicKeyHex,
        nowMs,
      }),
      { ok: false, reason: 'INVALID_SIGNATURE' },
    )

    // Autre école
    assert.deepEqual(
      verifyHubReplicateRequest({
        hubId: headers['x-hub-id'],
        schoolId: schoolB,
        timestampRaw: headers['x-hub-timestamp'],
        signatureHex: headers['x-hub-signature'],
        body,
        publicKeyHex,
        nowMs,
      }),
      { ok: false, reason: 'INVALID_SIGNATURE' },
    )

    // Horodatage hors fenêtre (±5 min)
    assert.deepEqual(
      verifyHubReplicateRequest({
        hubId: headers['x-hub-id'],
        schoolId: schoolA,
        timestampRaw: headers['x-hub-timestamp'],
        signatureHex: headers['x-hub-signature'],
        body,
        publicKeyHex,
        nowMs: nowMs + HUB_AUTH_MAX_SKEW_MS + 1,
      }),
      { ok: false, reason: 'TIMESTAMP_SKEW' },
    )

    // Isolation de protocole : une signature d'enrôlement ne passe pas sur /api/sync/replicate
    const enrollMsg = buildHubEnrollMessage({ hubId: 'hub-abc', codeHash: sha256Hex('CODE'), timestampMs: nowMs })
    const enrollSig = sign(null, Buffer.from(enrollMsg, 'utf8'), privateKey).toString('hex')
    assert.deepEqual(
      verifyHubReplicateRequest({
        hubId: 'hub-abc',
        schoolId: schoolA,
        timestampRaw: String(nowMs),
        signatureHex: enrollSig,
        body,
        publicKeyHex,
        nowMs,
      }),
      { ok: false, reason: 'INVALID_SIGNATURE' },
    )
  })

  it('génère et contrôle les codes d’enrôlement jetables (normalisation, expiration, usage unique)', () => {
    const code = generateEnrollmentCode()
    assert.match(code, /^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/)
    assert.equal(normalizeEnrollmentCode(` ${code.toLowerCase()} `), code.replace(/-/g, ''))

    const now = new Date('2026-12-21T16:00:00.000Z')
    const record = { codeHash: hashEnrollmentCode(code), expiresAt: new Date(now.getTime() + 60_000), usedAt: null }

    assert.deepEqual(checkEnrollmentCodeRecord(record, code.toLowerCase(), now), { ok: true })
    assert.deepEqual(checkEnrollmentCodeRecord(record, 'AAAA-BBBB-CCCC-DDDD', now), { ok: false, reason: 'INVALID_CODE' })
    assert.deepEqual(checkEnrollmentCodeRecord({ ...record, usedAt: now }, code, now), { ok: false, reason: 'ALREADY_USED' })
    assert.deepEqual(checkEnrollmentCodeRecord(record, code, new Date(now.getTime() + 60_001)), { ok: false, reason: 'EXPIRED' })
    assert.deepEqual(checkEnrollmentCodeRecord(null, code, now), { ok: false, reason: 'INVALID_CODE' })
  })
})

describe('T1d-suite Lot 1 — agrégat finance par école (SchoolMetricsSnapshot, Q2 / D20)', () => {
  it('calcule effectifs, encaissements et impayés en centimes, en excluant les annulations et en bornant les trop-perçus', () => {
    const now = new Date('2026-12-21T16:00:00.000Z')
    const snap = computeSchoolMetricsSnapshot({
      activeEnrollments: 124,
      payments: [
        { amount: '10000.10', canceledAt: null },
        { amount: 20000.2, canceledAt: null },
        { amount: 50000, canceledAt: now }, // annulé : exclu
      ],
      studentFees: [
        { id: 'f1', amountDue: 15000, discount: 2000 }, // net 13000, payé 10000 → impayé 3000
        { id: 'f2', amountDue: 10000, discount: 0 }, // net 10000, payé 12000 (crédit) → impayé 0
        { id: 'f3', amountDue: 5000, discount: 6000 }, // remise > dû → net 0, impayé 0
      ],
      allocations: [
        { studentFeeId: 'f1', amount: 10000, paymentCanceledAt: null },
        { studentFeeId: 'f1', amount: 3000, paymentCanceledAt: now }, // paiement annulé : exclu
        { studentFeeId: 'f2', amount: 12000, paymentCanceledAt: null },
      ],
      computedAt: now,
    })

    assert.equal(snap.activeEnrollments, 124)
    assert.equal(snap.totalReceiptsCents, 3_000_030)
    assert.equal(snap.totalReceipts, 30000.3)
    assert.equal(snap.totalUnpaidCents, 300_000)
    assert.equal(snap.totalUnpaid, 3000)
    assert.equal(snap.computedAt, now.toISOString())
  })
})
