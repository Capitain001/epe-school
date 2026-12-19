import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  AVATAR_MAX_BYTES,
  avatarFileName,
  avatarPublicId,
  buildAvatarPath,
  detectAvatarMime,
  parseAvatarPath,
  validateAvatarBytes,
} from '../src/services/user/avatar.policy.ts'
import { cloudinaryConfig, signCloudinaryParams } from '../src/lib/avatars/cloudinary.ts'
import { resolveStorageRoot } from '../src/lib/storage/storedFiles.ts'

const SCHOOL = '0b0c6b0e-3a4c-4f7a-9a52-6d1f0f6f4a10'
const USER = '7f2d9a54-1c3e-4b8d-8f0a-2a9d5e6b7c11'
const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10])
const webp = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50])

test('le chemin d’avatar est versionné et se relit à l’identique', () => {
  const path = buildAvatarPath(SCHOOL, USER, 1766150000000)
  assert.equal(path, `schools/${SCHOOL}/avatars/${USER}-1766150000000`)
  assert.deepEqual(parseAvatarPath(path), { schoolId: SCHOOL, userId: USER, version: 1766150000000 })
})

test('un chemin hors format est refusé (traversée, URL, extension)', () => {
  for (const bad of [`../${SCHOOL}`, `schools/${SCHOOL}/avatars/../x-1766150000000`, 'https://x.test/a.png', `schools/${SCHOOL}/avatars/${USER}-1766150000000.png`, '']) {
    assert.equal(parseAvatarPath(bad), null, bad)
  }
})

test('noms de fichier et identifiants Cloudinary par variante', () => {
  const path = buildAvatarPath(SCHOOL, USER, 1766150000000)
  assert.equal(avatarFileName(path, 'thumb'), `${path}.thumb`)
  assert.equal(avatarPublicId(path, 'full'), `${path}_full`)
})

test('le type réel est lu dans les octets, pas annoncé', () => {
  assert.equal(detectAvatarMime(jpeg), 'image/jpeg')
  assert.equal(detectAvatarMime(webp), 'image/webp')
  assert.equal(detectAvatarMime(Uint8Array.from([0x89, 0x50, 0x4e, 0x47])), null) // PNG : le client convertit avant l'envoi
  assert.equal(detectAvatarMime(new Uint8Array()), null)
})

test('validation : vide, trop lourd, format inconnu', () => {
  assert.equal(validateAvatarBytes(jpeg, 'full'), null)
  assert.equal(validateAvatarBytes(new Uint8Array(), 'full'), 'Image vide')
  assert.match(validateAvatarBytes(new Uint8Array(AVATAR_MAX_BYTES.thumb + 1).fill(0xff), 'thumb')!, /trop lourde/)
  assert.match(validateAvatarBytes(Uint8Array.from([1, 2, 3]), 'full')!, /Format/)
})

test('signature Cloudinary : exemple de la documentation officielle', () => {
  const signature = signCloudinaryParams(
    { eager: 'w_400,h_300,c_pad|w_260,h_200,c_crop', public_id: 'sample_image', timestamp: 1315060510 },
    'abcd',
  )
  assert.equal(signature, 'bfd09f95f331f558cbd1320e67aa8d488770583e')
})

test('Cloudinary n’est actif que si les trois variables sont posées', () => {
  assert.equal(cloudinaryConfig({ CLOUDINARY_CLOUD_NAME: 'c', CLOUDINARY_API_KEY: 'k' }), null)
  assert.deepEqual(cloudinaryConfig({ CLOUDINARY_CLOUD_NAME: 'c', CLOUDINARY_API_KEY: 'k', CLOUDINARY_API_SECRET: 's' }), { cloudName: 'c', apiKey: 'k', apiSecret: 's' })
})

test('dossier de stockage : STORAGE_DIR, sinon à côté de la base du hub', () => {
  assert.match(resolveStorageRoot({ STORAGE_DIR: '/data/files' }).replaceAll('\\', '/'), /\/data\/files$/)
  assert.match(resolveStorageRoot({ PGLITE_DATA_DIR: '/hub/db' }).replaceAll('\\', '/'), /\/hub\/storage$/)
})
