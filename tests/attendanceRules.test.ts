import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { UserRole } from '../src/generated/prisma/client.ts'
import type { SchoolAccessOptions } from '../src/services/auth/permission/resolveSchoolAccess.ts'
import { resolveSchoolAccess } from '../src/services/auth/permission/resolveSchoolAccess.ts'
import { getAttendanceRejectionReason } from '../src/services/attendance/policy.ts'

const options = {
  permission: { resource: 'ATTENDANCE', action: 'CREATE' },
  ownershipRoles: ['TEACHER'],
} satisfies SchoolAccessOptions
const access = (roles: UserRole[]) => resolveSchoolAccess(roles, [], options)

test('accès : admin total, enseignant borné à ses créneaux, personnel refusé', () => {
  assert.deepEqual(access(['ADMIN']), { allowed: true, isOwnershipScoped: false })
  assert.deepEqual(access(['TEACHER']), { allowed: true, isOwnershipScoped: true })
  assert.deepEqual(access(['PERSONNEL']), { allowed: false })
  assert.deepEqual(access([]), { allowed: false })
  assert.deepEqual(
    resolveSchoolAccess(['TEACHER'], [], { ownershipRoles: ['TEACHER'] }),
    { allowed: true, isOwnershipScoped: true },
  )
})

const context = {
  date: '2026-12-04',
  today: '2026-12-04',
  userId: 'u1',
  isOwnershipScoped: true,
  slot: { classroomId: 'c1', dayOfWeek: 5, teacherUserId: 'u1' },
  enrollment: { classroomId: 'c1', enrolledAt: new Date('2026-12-04T10:00:00Z'), leftAt: null },
}

test('pointage : cas valide et refus', () => {
  assert.equal(getAttendanceRejectionReason(context), null)
  assert.equal(getAttendanceRejectionReason({ ...context, userId: 'u2' }), 'Créneau non autorisé')
  assert.equal(getAttendanceRejectionReason({ ...context, today: '2026-12-03' }), 'Date dans le futur')
  assert.equal(getAttendanceRejectionReason({ ...context, date: '2026-12-03' }), 'Date hors du jour du créneau')
  assert.equal(getAttendanceRejectionReason({ ...context, date: '2026-11-27' }), 'Élève non inscrit à cette date')
})
