// Allowlist des Server Actions exposées en HTTP (POST /api/rpc/<action>).
// Une action absente d'ici n'est pas routable (404). Chaque action fait ses propres contrôles d'accès.
// Ne jamais exposer une action qui accepterait un schoolId/rôle venant du client.

import { createAcademicYearAction, updateAcademicYearAction, setCurrentAcademicYearAction, getAcademicYearsAction } from '@/services/academic-year/actions'
import { createClassSubjectAction, updateClassSubjectAction, deleteClassSubjectAction, getClassSubjectsAction } from '@/services/class-subject/actions'
import { createClassroomAction, updateClassroomAction, removeClassroomAction, getClassroomsAction } from '@/services/classroom/actions'
import { createCycleAction, updateCycleAction, deleteCycleAction, getCyclesAction } from '@/services/cycle/actions'
import { createEnrollmentAction, changeEnrollmentClassAction, withdrawEnrollmentAction, getEnrollmentsAction } from '@/services/enrollment/actions'
import { createGradeLevelAction, updateGradeLevelAction, deleteGradeLevelAction, getGradeLevelsAction } from '@/services/grade-level/actions'
import { createRoomAction, updateRoomAction, deleteRoomAction, getRoomsAction } from '@/services/room/actions'
import { createSeriesAction, updateSeriesAction, deleteSeriesAction, getSeriesListAction } from '@/services/series/actions'
import { createStudentAction, updateStudentAction, removeStudentAction, getStudentsAction, getStudentAction } from '@/services/student/actions'
import { createSubjectAction, updateSubjectAction, deleteSubjectAction, getSubjectsAction } from '@/services/subject/actions'
import { createTeacherAction, removeTeacherAction, getTeachersAction } from '@/services/teacher/actions'
import { getRecentLoginsAction, getAccountActivityAction, revokeUserSessionAction } from '@/services/user-session/actions'
import { blockUserDeviceAction, unblockUserDeviceAction } from '@/services/user-device/actions'
import { blockMemberAction, unblockMemberAction } from '@/services/user-school/actions'
import { createTimetableSlotAction, updateTimetableSlotAction, removeTimetableSlotAction, getTimetableSlotsAction } from '@/services/timetable-slot/actions'
import { createTermAction, updateTermAction, deleteTermAction, getTermsAction } from '@/services/term/actions'

export const ACTIONS = {
  // academic-year
  createAcademicYearAction,
  updateAcademicYearAction,
  setCurrentAcademicYearAction,
  getAcademicYearsAction,
  // class-subject
  createClassSubjectAction,
  updateClassSubjectAction,
  deleteClassSubjectAction,
  getClassSubjectsAction,
  // classroom
  createClassroomAction,
  updateClassroomAction,
  removeClassroomAction,
  getClassroomsAction,
  // cycle
  createCycleAction,
  updateCycleAction,
  deleteCycleAction,
  getCyclesAction,
  // enrollment
  createEnrollmentAction,
  changeEnrollmentClassAction,
  withdrawEnrollmentAction,
  getEnrollmentsAction,
  // grade-level
  createGradeLevelAction,
  updateGradeLevelAction,
  deleteGradeLevelAction,
  getGradeLevelsAction,
  // room
  createRoomAction,
  updateRoomAction,
  deleteRoomAction,
  getRoomsAction,
  // series
  createSeriesAction,
  updateSeriesAction,
  deleteSeriesAction,
  getSeriesListAction,
  // student
  createStudentAction,
  updateStudentAction,
  removeStudentAction,
  getStudentsAction,
  getStudentAction,
  // subject
  createSubjectAction,
  updateSubjectAction,
  deleteSubjectAction,
  getSubjectsAction,
  // teacher
  createTeacherAction,
  removeTeacherAction,
  getTeachersAction,
  // term
  createTermAction,
  updateTermAction,
  deleteTermAction,
  getTermsAction,
  // timetable-slot
  createTimetableSlotAction,
  updateTimetableSlotAction,
  removeTimetableSlotAction,
  getTimetableSlotsAction,
  // user-session / user-device / user-school (suivi des connexions et blocage)
  getRecentLoginsAction,
  getAccountActivityAction,
  revokeUserSessionAction,
  blockUserDeviceAction,
  unblockUserDeviceAction,
  blockMemberAction,
  unblockMemberAction,
} as const

/** Actions appelables sans session (aucune pour l'instant : tout est authentifié par défaut). */
export const PUBLIC_ACTIONS: ReadonlySet<string> = new Set()
