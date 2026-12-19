import 'server-only'
import { findAbsenceJustificationForDocument } from '@/services/absence-justification/server'
import { findAnnouncementForDocument } from '@/services/announcement/server'
import { findApplicantForDocument } from '@/services/applicant/server'
import { findClassCouncilForDocument } from '@/services/class-council/server'
import { findClassroomForDocument } from '@/services/classroom/server'
import { findDisciplineIncidentForDocument } from '@/services/discipline-incident/server'
import { findExpenseForDocument } from '@/services/expense/server'
import { findPaymentForDocument } from '@/services/payment/server'
import { findStudentForDocument } from '@/services/student/server'
import { findTeacherForDocument } from '@/services/teacher/server'
import { findUserForDocument } from '@/services/user-school/server'
import type { AttachableResourceType } from '@/lib/storage/storageKeys'

type Found = { id: string; status?: string } | null

const finders: Record<AttachableResourceType, (id: string, schoolId: string) => Promise<Found>> = {
  STUDENT: findStudentForDocument,
  APPLICANT: findApplicantForDocument,
  PAYMENT: findPaymentForDocument,
  EXPENSE: findExpenseForDocument,
  CLASS_COUNCIL: findClassCouncilForDocument,
  ANNOUNCEMENT: findAnnouncementForDocument,
  DISCIPLINE_INCIDENT: findDisciplineIncidentForDocument,
  ATTENDANCE_JUSTIFICATION: findAbsenceJustificationForDocument,
  TEACHER: findTeacherForDocument,
  CLASSROOM: findClassroomForDocument,
  USER: findUserForDocument,
}

/**
 * Vérifie, avant toute écriture, que `resourceId` existe DANS l'école (aucune contrainte référentielle sur la cible,
 * c'est une règle applicative) et rend son statut utile à l'intégrité historique (D9). Chaque service propriétaire
 * expose son finder : ce module ne lit jamais directement un modèle qui n'est pas à lui.
 */
export async function resolveDocumentResource(resourceType: string, resourceId: string, schoolId: string) {
  const finder = finders[resourceType as AttachableResourceType]
  if (!finder) return null
  const found = await finder(resourceId, schoolId)
  return found ? { id: found.id, status: found.status ?? null } : null
}
