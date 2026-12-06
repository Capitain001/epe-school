import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deriveConstraintNames } from '../scripts/generate/db/constraints-schema.ts'
import { renderConstraintsModule } from '../scripts/generate/db/constraints-render.ts'
import { toConstantCase, toKeyedNames } from '../scripts/generate/db/render.ts'
import { parsePrismaSources, writableFields } from '../scripts/generate/utils/prisma-schema.ts'

const SCHEMA = `
enum Status { OPEN CLOSED }
model Room {
  id        String   @id @default(uuid()) @db.Uuid
  schoolId  String   @db.Uuid
  name      String
  code      String   @unique
  status    Status   @default(OPEN)
  deletedAt DateTime?
  school    School   @relation(fields: [schoolId], references: [id])
  slots     Slot[]
  @@unique([schoolId, name])
  @@unique([id, schoolId], map: "room_tenant_key")
}
model School {
  id String @id
}
model Slot {
  id String @id
  roomId String
  schoolId String
  room Room @relation(fields: [roomId, schoolId], references: [id, schoolId])
}
`

test('toConstantCase / toKeyedNames', () => {
  assert.equal(toConstantCase('AcademicYear_schoolId_name_key'), 'ACADEMIC_YEAR_SCHOOL_ID_NAME_KEY')
  assert.deepEqual(toKeyedNames(['a_key', 'a_key']), { A_KEY: 'a_key' })
  assert.throws(() => toKeyedNames(['a-b', 'a_b']), /Collision/)
})

test('deriveConstraintNames suit les conventions Prisma', () => {
  const { uniques, foreignKeys } = deriveConstraintNames(parsePrismaSources([SCHEMA]))
  assert.deepEqual(uniques.sort(), ['Room_code_key', 'Room_schoolId_name_key', 'room_tenant_key'])
  assert.deepEqual(foreignKeys.sort(), ['Room_schoolId_fkey', 'Slot_roomId_schoolId_fkey'])
})

test('renderConstraintsModule émet un module trié et référençable', () => {
  const out = renderConstraintsModule({ uniques: ['b_key', 'a_key'], foreignKeys: [] }, 'test')
  assert.ok(out.indexOf('"A_KEY"') < out.indexOf('"B_KEY"'))
  assert.ok(out.includes('"FOREIGN_KEYS": {}'))
  assert.ok(out.endsWith('\n'))
})

test('writableFields exclut id, tenant, horodatages et relations', () => {
  const room = parsePrismaSources([SCHEMA]).models.get('Room')!
  assert.deepEqual(writableFields(room).map((f) => f.name), ['name', 'code', 'status'])
})
