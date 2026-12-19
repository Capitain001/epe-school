import 'server-only'
import { invalidateEvent } from '@/cache/server/graph'
import { logAuditAsync } from '@/services/audit-log/server'
import { findStudentPerson } from '@/services/student/server'
import { setPersonAvatar } from '@/services/user/server'
import { buildAvatarPath, validateAvatarBytes, AVATAR_SIZES, type AvatarSize } from '@/services/user/avatar.policy'
import { removeAvatarFiles, writeAvatarFiles } from '@/lib/avatars/files'
import { flushPendingMirrors, isCloudMirrorEnabled, mirrorAvatar, removeFromCloud } from '@/lib/avatars/mirror'

export type PhotoResult = { data: { avatarUrl: string | null } } | { error: string; status: 400 | 404 }
type Actor = { userId: string; schoolId: string }

const NOT_FOUND = { error: 'Élève introuvable', status: 404 } as const

/** Nettoie ce qui n'est plus référencé (disque, puis copie en ligne) ; sans incidence sur le résultat. */
function discard(avatarPath: string | null) {
  if (!avatarPath) return
  void removeAvatarFiles(avatarPath).catch((error) => console.error('avatar', error))
  void removeFromCloud(avatarPath).catch((error) => console.error('avatar', error))
}

/**
 * Remplace la photo d'un élève de l'école : valide les deux variantes, les écrit sur le disque du hub, repointe
 * `User.avatarUrl`, nettoie l'ancienne photo et lance la copie Cloudinary (non bloquante, rejouée si elle échoue).
 */
export async function replaceStudentPhoto(actor: Actor, studentId: string, files: Record<AvatarSize, Uint8Array>): Promise<PhotoResult> {
  for (const size of AVATAR_SIZES) {
    const invalid = validateAvatarBytes(files[size], size)
    if (invalid) return { error: invalid, status: 400 }
  }

  const person = await findStudentPerson(studentId, actor.schoolId)
  if (!person) return NOT_FOUND

  const avatarPath = buildAvatarPath(actor.schoolId, person.id, Date.now())
  await writeAvatarFiles(avatarPath, files, isCloudMirrorEnabled())
  try {
    await setPersonAvatar(person.id, avatarPath)
  } catch (error) {
    await removeAvatarFiles(avatarPath) // la base n'a pas bougé : aucun fichier orphelin
    throw error
  }

  await invalidateEvent('STUDENT_UPDATED', actor.schoolId, studentId)
  discard(person.avatarUrl)
  void mirrorAvatar(avatarPath).then(() => flushPendingMirrors()).catch((error) => console.error('avatar', error))
  logAuditAsync({ userId: actor.userId, schoolId: actor.schoolId, action: 'UPDATE', resource: 'STUDENT_PHOTO', resourceId: studentId })
  return { data: { avatarUrl: avatarPath } }
}

/** Retire la photo d'un élève de l'école (les initiales reprennent la place). */
export async function removeStudentPhoto(actor: Actor, studentId: string): Promise<PhotoResult> {
  const person = await findStudentPerson(studentId, actor.schoolId)
  if (!person) return NOT_FOUND

  await setPersonAvatar(person.id, null)
  await invalidateEvent('STUDENT_UPDATED', actor.schoolId, studentId)
  discard(person.avatarUrl)
  logAuditAsync({ userId: actor.userId, schoolId: actor.schoolId, action: 'DELETE', resource: 'STUDENT_PHOTO', resourceId: studentId })
  return { data: { avatarUrl: null } }
}
