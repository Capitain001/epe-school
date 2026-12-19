import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inspectDocxArchive } from '../src/lib/files/inspectDocxArchive.ts'
import { buildDocumentKey, parseStoredFileKey } from '../src/lib/storage/storageKeys.ts'
import { buildDocumentContentDisposition, checkStorageQuota, detectDocumentType, readStorageLimit, sanitizeDocumentName, validateDocumentBytes } from '../src/services/document/files.policy.ts'
import { canCreateDocument, canReadDocument, canRemoveDocument } from '../src/services/document/policy.ts'

const SCHOOL = '11111111-1111-4111-8111-111111111111'
const RES = '22222222-2222-4222-8222-222222222222'
const DOC = '33333333-3333-4333-8333-333333333333'

/** ZIP minimal : entrées sans compression (suffisant, seul le répertoire central compte). */
function zip(names: string[]) {
  const chunks: Buffer[] = []
  const central: Buffer[] = []
  let offset = 0
  for (const name of names) {
    const nameBytes = Buffer.from(name)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(nameBytes.length, 26)
    chunks.push(local, nameBytes)
    const entry = Buffer.alloc(46)
    entry.writeUInt32LE(0x02014b50, 0)
    entry.writeUInt16LE(nameBytes.length, 28)
    entry.writeUInt32LE(offset, 42)
    central.push(entry, nameBytes)
    offset += 30 + nameBytes.length
  }
  const centralBytes = Buffer.concat(central)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(names.length, 8)
  eocd.writeUInt16LE(names.length, 10)
  eocd.writeUInt32LE(centralBytes.length, 12)
  eocd.writeUInt32LE(offset, 16)
  return new Uint8Array(Buffer.concat([...chunks, centralBytes, eocd]))
}

const DOCX = zip(['[Content_Types].xml', 'word/document.xml'])
const bytes = (...values: number[]) => new Uint8Array(values)

test('détection par signature : le type annoncé n’est jamais cru', () => {
  assert.equal(detectDocumentType(Buffer.from('%PDF-1.7 ...'))?.extension, 'pdf')
  assert.equal(detectDocumentType(bytes(0xff, 0xd8, 0xff, 0xe0))?.extension, 'jpg')
  assert.equal(detectDocumentType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))?.extension, 'png')
  assert.equal(detectDocumentType(Buffer.from('MZ\x90\x00 exécutable')), null) // faux .pdf qui est un exécutable
  assert.equal(detectDocumentType(Buffer.from('')), null)
})

test('DOCX : ZIP valide avec les entrées Word, sans macro', () => {
  assert.deepEqual(validateDocumentBytes(DOCX), { detected: { mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', extension: 'docx' } })
  assert.ok('error' in validateDocumentBytes(zip(['readme.txt', 'photo.jpg']))) // ZIP qui n'est pas un DOCX
  assert.ok('error' in validateDocumentBytes(zip(['[Content_Types].xml', 'word/document.xml', 'word/vbaProject.bin']))) // macro
  assert.equal(inspectDocxArchive(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3])).ok, false) // tronqué
})

test('taille : vide et au-delà de 10 Mo refusés', () => {
  assert.ok('error' in validateDocumentBytes(new Uint8Array(0)))
  const big = new Uint8Array(10 * 1024 * 1024 + 1)
  big.set(Buffer.from('%PDF-'))
  assert.ok('error' in validateDocumentBytes(big))
  const max = new Uint8Array(10 * 1024 * 1024)
  max.set(Buffer.from('%PDF-'))
  assert.ok('detected' in validateDocumentBytes(max))
})

test('nom affiché : nettoyé, jamais un chemin', () => {
  assert.equal(sanitizeDocumentName('  ../../etc/passwd\u0000.pdf '), '.. .. etc passwd.pdf')
  assert.equal(sanitizeDocumentName('a\\b/c\u202e.pdf'), 'a b c.pdf')
  assert.equal(sanitizeDocumentName('e\u0301cole.pdf'), 'école.pdf') // NFC
  assert.equal(Array.from(sanitizeDocumentName('x'.repeat(500))).length, 200)
})

test('Content-Disposition : pièce jointe, nom encodé, extension réelle', () => {
  const header = buildDocumentContentDisposition('PV "conseil" é;1', 'pdf')
  assert.ok(header.startsWith('attachment; filename="PV _conseil_ __1.pdf"; '))
  assert.match(header, /filename\*=UTF-8''PV%20%22conseil%22%20%C3%A9%3B1\.pdf$/)
  assert.ok(!header.includes('\n'))
  assert.match(buildDocumentContentDisposition('', 'png'), /document\.png/)
})

test('parseStoredFileKey : formes strictes par famille', () => {
  const key = buildDocumentKey({ schoolId: SCHOOL, resourceType: 'DISCIPLINE_INCIDENT', resourceId: RES, documentId: DOC, extension: 'pdf' })
  assert.deepEqual(parseStoredFileKey(key), { family: 'resources', schoolId: SCHOOL, resourceType: 'DISCIPLINE_INCIDENT', resourceId: RES, documentId: DOC, extension: 'pdf' })
  assert.equal(parseStoredFileKey(`schools/${SCHOOL}/report-cards/${RES}-v3.pdf`)?.family, 'report-cards')
  assert.equal(parseStoredFileKey(`schools/${SCHOOL}/avatars/${RES}-1766102400000.full`)?.family, 'avatars')
  for (const bad of [
    `../${key}`,
    key.replace('resources', '../resources'),
    key.replace('.pdf', '.exe'),
    key.replace('.pdf', '.pdf/../x'),
    key.replace('/DISCIPLINE_INCIDENT/', '/COURSE/'),
    key.replace(SCHOOL, '..'),
    `${key}\u0000`,
    `/${key}`,
    key.replace(/\//g, '\\'),
  ]) {
    assert.equal(parseStoredFileKey(bad), null, bad)
  }
})

test('quota : illimité sans limite, sinon somme comparée', () => {
  assert.equal(checkStorageQuota({ used: 5, incoming: 5, limit: null }).ok, true)
  assert.equal(checkStorageQuota({ used: 5, incoming: 5, limit: undefined }).ok, true)
  assert.equal(checkStorageQuota({ used: 5, incoming: 5, limit: 10 }).ok, true)
  assert.equal(checkStorageQuota({ used: 6, incoming: 5, limit: 10 }).ok, false)
  assert.equal(readStorageLimit({ maxStorageBytes: 100 }), 100)
  assert.equal(readStorageLimit({ maxStorageBytes: null }), null)
  assert.equal(readStorageLimit({}), null)
  assert.equal(readStorageLimit(null), null)
})

const grant = (resource: string, ...actions: string[]) => actions.map((action) => ({ resource, action }))
const clerk = { roles: ['STAFF'], permissions: [...grant('DOCUMENT', 'READ', 'CREATE'), ...grant('STUDENT', 'READ')] }

test('droits : double contrôle DOCUMENT + lecture de la ressource rattachée', () => {
  assert.equal(canReadDocument(clerk, { resourceType: 'STUDENT', type: 'GENERAL' }), true)
  assert.equal(canCreateDocument(clerk, { resourceType: 'STUDENT', type: 'GENERAL' }), true)
  assert.equal(canReadDocument(clerk, { resourceType: 'DISCIPLINE_INCIDENT', type: 'DISCIPLINE' }), false) // DOCUMENT seul ne suffit pas
  assert.equal(canReadDocument({ roles: ['STAFF'], permissions: grant('STUDENT', 'READ') }, { resourceType: 'STUDENT', type: 'GENERAL' }), false)
  assert.equal(canRemoveDocument(clerk, { resourceType: 'STUDENT', type: 'GENERAL' }), false) // pas de DELETE
  assert.equal(canReadDocument(clerk, { resourceType: 'COURSE', type: 'GENERAL' }), false)
  assert.equal(canReadDocument(clerk, { resourceType: 'EVENT', type: 'GENERAL' }), false)
})

test('droits : pièces MEDICAL par droit dédié ; ADMIN et DIRECTOR ont tout', () => {
  assert.equal(canReadDocument(clerk, { resourceType: 'STUDENT', type: 'MEDICAL' }), false)
  const nurse = { roles: ['STAFF'], permissions: [...clerk.permissions, ...grant('DOCUMENT_MEDICAL', 'READ')] }
  assert.equal(canReadDocument(nurse, { resourceType: 'STUDENT', type: 'MEDICAL' }), true)
  assert.equal(canCreateDocument(nurse, { resourceType: 'STUDENT', type: 'MEDICAL' }), false) // READ seulement
  assert.equal(canReadDocument({ roles: ['DIRECTOR'], permissions: [] }, { resourceType: 'STUDENT', type: 'MEDICAL' }), true)
  assert.equal(canCreateDocument({ roles: ['ADMIN'], permissions: [] }, { resourceType: 'ANNOUNCEMENT', type: 'GENERAL' }), true)
})

test('droits : parents et élèves n’ont aucun accès', () => {
  const all = [...grant('DOCUMENT', 'READ', 'CREATE', 'DELETE'), ...grant('STUDENT', 'READ')]
  for (const role of ['PARENT', 'STUDENT']) {
    assert.equal(canReadDocument({ roles: [role], permissions: all }, { resourceType: 'STUDENT', type: 'GENERAL' }), false)
  }
  assert.equal(canReadDocument({ roles: [], permissions: all }, { resourceType: 'STUDENT', type: 'GENERAL' }), false)
})

test('D9 : un justificatif d’encaissement ne se supprime pas', () => {
  const accountant = { roles: ['STAFF'], permissions: [...grant('DOCUMENT', 'READ', 'CREATE', 'DELETE'), ...grant('PAYMENT', 'READ'), ...grant('EXPENSE', 'READ')] }
  assert.equal(canRemoveDocument(accountant, { resourceType: 'PAYMENT', type: 'FINANCE' }), false)
  assert.equal(canRemoveDocument({ roles: ['ADMIN'], permissions: [] }, { resourceType: 'PAYMENT', type: 'FINANCE' }), false)
  assert.equal(canRemoveDocument(accountant, { resourceType: 'EXPENSE', type: 'FINANCE', resourceStatus: 'APPROVED' }), false)
  assert.equal(canRemoveDocument(accountant, { resourceType: 'EXPENSE', type: 'FINANCE', resourceStatus: 'PAID' }), false)
  assert.equal(canRemoveDocument(accountant, { resourceType: 'EXPENSE', type: 'FINANCE', resourceStatus: 'PENDING' }), true)
  assert.equal(canRemoveDocument(accountant, { resourceType: 'EXPENSE', type: 'FINANCE', resourceStatus: 'REJECTED' }), true)
})

test('disque : écriture atomique, lecture, liste, suppression, aucune traversée', async () => {
  const { mkdtemp, readdir, rm } = await import('node:fs/promises')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { isTemporaryKey, listStoredFileKeys, readStoredFile, removeStoredFile, resolveStoredPath, writeStoredFile } = await import('../src/lib/storage/storedFiles.ts')
  const root = await mkdtemp(join(tmpdir(), 'epe-storage-'))
  const previous = process.env.STORAGE_DIR
  process.env.STORAGE_DIR = root
  try {
    const key = buildDocumentKey({ schoolId: SCHOOL, resourceType: 'STUDENT', resourceId: RES, documentId: DOC, extension: 'pdf' })
    await writeStoredFile(key, Buffer.from('%PDF-1.7'))
    await writeStoredFile(key, Buffer.from('%PDF-1.7 v2')) // remplacement
    assert.equal(Buffer.from((await readStoredFile(key))!).toString(), '%PDF-1.7 v2')
    assert.deepEqual(await listStoredFileKeys(`schools/${SCHOOL}`), [key])
    assert.ok(!(await listStoredFileKeys()).some(isTemporaryKey)) // aucun temporaire laissé
    assert.equal(await readStoredFile('../secret'), null)
    assert.equal(resolveStoredPath('schools/../../x'), null)
    assert.equal(resolveStoredPath('/etc/passwd'), null)
    await assert.rejects(writeStoredFile('../evil', Buffer.from('x')))
    await removeStoredFile(key)
    assert.equal(await readStoredFile(key), null)
    await removeStoredFile(key) // idempotent
    assert.deepEqual(await readdir(root).then((names) => names.filter((n) => n.endsWith('.tmp'))), [])
  } finally {
    if (previous === undefined) delete process.env.STORAGE_DIR
    else process.env.STORAGE_DIR = previous
    await rm(root, { recursive: true, force: true })
  }
})

test('purge : suppression à 30 jours, orphelins après la grâce, lignes sans fichier signalées', async () => {
  const { planDocumentPurge, findStorageDrift } = await import('../src/services/document/purge.policy.ts')
  const { isTemporaryKey } = await import('../src/lib/storage/storedFiles.ts')
  const now = new Date('2026-12-19T12:00:00Z')
  const deletedBefore = new Date(now.getTime() - 30 * 86_400_000)
  const keyOf = (documentId: string) => buildDocumentKey({ schoolId: SCHOOL, resourceType: 'STUDENT', resourceId: RES, documentId, extension: 'pdf' })
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'].map((c) => c.repeat(8) + '-aaaa-4aaa-8aaa-' + c.repeat(12))
  const [active, deletedOld, deletedRecent, orphanOld, orphanFresh, missing] = ids.map(keyOf)
  const ago = (ms: number) => new Date(now.getTime() - ms)
  const documents = [
    { id: 'd1', schoolId: SCHOOL, path: active!, deletedAt: null },
    { id: 'd2', schoolId: SCHOOL, path: deletedOld!, deletedAt: ago(31 * 86_400_000) },
    { id: 'd3', schoolId: SCHOOL, path: deletedRecent!, deletedAt: ago(5 * 86_400_000) },
    { id: 'd6', schoolId: SCHOOL, path: missing!, deletedAt: null },
  ]
  const files = [
    { key: active!, modifiedAt: ago(90 * 86_400_000) },
    { key: deletedOld!, modifiedAt: ago(90 * 86_400_000) },
    { key: deletedRecent!, modifiedAt: ago(90 * 86_400_000) },
    { key: orphanOld!, modifiedAt: ago(2 * 3_600_000) },
    { key: orphanFresh!, modifiedAt: ago(10 * 60_000) }, // envoi en cours : pas purgé
    { key: `schools/${SCHOOL}/avatars/${RES}-1766102400000.full`, modifiedAt: ago(90 * 86_400_000) }, // photos : hors purge
    { key: `${active}.abc123.tmp`, modifiedAt: ago(3 * 3_600_000) },
  ]
  const plan = planDocumentPurge({ documents, files, deletedBefore, now, isTemporary: isTemporaryKey })
  assert.deepEqual(plan.removeDeleted, [deletedOld])
  assert.deepEqual(plan.removeOrphans, [orphanOld])
  assert.deepEqual(plan.removeTemporary, [`${active}.abc123.tmp`])
  assert.deepEqual(plan.missingFiles, [{ documentId: 'd6', schoolId: SCHOOL }])
  assert.deepEqual(findStorageDrift([{ schoolId: SCHOOL, usedStorage: 10 }], new Map([[SCHOOL, 10]])), [])
  assert.deepEqual(findStorageDrift([{ schoolId: SCHOOL, usedStorage: 10 }], new Map([[SCHOOL, 7]])), [{ schoolId: SCHOOL, recorded: 10, actual: 7 }])
})

test('chemin Windows : la clé la plus longue sous un dossier réaliste reste sous 260 caractères', () => {
  const key = buildDocumentKey({ schoolId: SCHOOL, resourceType: 'ATTENDANCE_JUSTIFICATION', resourceId: RES, documentId: DOC, extension: 'docx' })
  const prefix = 'C:\\Users\\Administrateur\\AppData\\Roaming\\com.epe.school\\storage'.padEnd(80, 'x')
  assert.ok(prefix.length + 1 + key.length < 260, String(prefix.length + key.length))
})

test('les constantes partagées avec les clients (packages/types) égalent celles du serveur', async () => {
  const shared = await import('../../../packages/types/src/documents.ts')
  const server = await import('../src/services/document/constants.ts')
  const keys = await import('../src/lib/storage/storageKeys.ts')
  assert.equal(shared.DOCUMENT_MAX_BYTES, server.DOCUMENT_MAX_BYTES)
  assert.deepEqual([...shared.DOCUMENT_TYPES], [...server.DOCUMENT_TYPES])
  assert.deepEqual([...shared.ATTACHABLE_RESOURCE_TYPES], [...keys.ATTACHABLE_RESOURCE_TYPES])
})
