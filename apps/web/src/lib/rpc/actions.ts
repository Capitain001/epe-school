// Allowlist des Server Actions exposées en HTTP (POST /api/rpc/<action>).
// Une action absente d'ici n'est pas routable (404). Chaque action fait ses propres contrôles d'accès.
// Ne jamais exposer une action qui accepterait un schoolId/rôle venant du client.

import { createAcademicYearAction, updateAcademicYearAction, setCurrentAcademicYearAction, getAcademicYearsAction } from '@/services/academic-year/actions'
import { createClassSubjectAction, updateClassSubjectAction, deleteClassSubjectAction, getClassSubjectsAction } from '@/services/class-subject/actions'
import { createClassroomAction, updateClassroomAction, removeClassroomAction, getClassroomsAction } from '@/services/classroom/actions'
import { createCycleAction, updateCycleAction, deleteCycleAction, getCyclesAction } from '@/services/cycle/actions'
import { createEnrollmentAction, changeEnrollmentClassAction, withdrawEnrollmentAction, promoteClassroomAction, enrollStudentsInBulkAction, getEnrollmentsAction, getStudentEnrollmentsAction } from '@/services/enrollment/actions'
import { getStudentProfileDetailsAction, upsertStudentProfileDetailsAction } from '@/services/student-info/actions/student-info.actions'
import { createGradeLevelAction, updateGradeLevelAction, deleteGradeLevelAction, getGradeLevelsAction } from '@/services/grade-level/actions'
import { createRoomAction, updateRoomAction, deleteRoomAction, getRoomsAction } from '@/services/room/actions'
import { createSeriesAction, updateSeriesAction, deleteSeriesAction, getSeriesListAction } from '@/services/series/actions'
import { createStudentAction, updateStudentAction, removeStudentAction, getStudentsAction, getStudentAction } from '@/services/student/actions'
import { createSubjectAction, updateSubjectAction, deleteSubjectAction, getSubjectsAction } from '@/services/subject/actions'
import { createTeacherAction, updateTeacherAction, removeTeacherAction, getTeachersAction, getVacataireHoursAction } from '@/services/teacher/actions'
import { createTeacherSubjectAction, deleteTeacherSubjectAction, getTeacherSubjectsAction } from '@/services/teacher-subject/actions'
import { createGuardianAction, updateGuardianAction, getGuardiansAction, getGuardianAction } from '@/services/guardian/actions'
import { createGuardianStudentAction, updateGuardianStudentAction, deleteGuardianStudentAction, getGuardianStudentsAction } from '@/services/guardian-student/actions'
import { createApplicantAction, updateApplicantAction, updateApplicantStatusAction, admitApplicantAction, getApplicantsAction, getApplicantAction } from '@/services/applicant/actions'
import { createStudentExitAction, getStudentExitsAction } from '@/services/student-exit/actions'
import { previewImportBatchAction, applyImportBatchAction, cancelImportBatchAction, getImportBatchesAction, getImportBatchAction } from '@/services/import-batch/actions'
import { getRecentLoginsAction, getAccountActivityAction, revokeUserSessionAction } from '@/services/user-session/actions'
import { blockUserDeviceAction, unblockUserDeviceAction } from '@/services/user-device/actions'
import { blockMemberAction, unblockMemberAction } from '@/services/user-school/actions'
import { createTimePeriodAction, updateTimePeriodAction, deleteTimePeriodAction, getTimePeriodsAction } from '@/services/time-period/actions'
import { createTimetableSlotAction, updateTimetableSlotAction, removeTimetableSlotAction, getTimetableSlotsAction } from '@/services/timetable-slot/actions'
import { createAbsenceJustificationAction, reviewAbsenceJustificationAction, getAbsenceJustificationsAction } from '@/services/absence-justification/actions'
import { createSlotExceptionAction, deleteSlotExceptionAction, getSlotExceptionsAction } from '@/services/slot-exception/actions'
import { createLessonLogAction, updateLessonLogAction, deleteLessonLogAction, getLessonLogsAction } from '@/services/lesson-log/actions'
import { createGradingScaleAction, updateGradingScaleAction, deleteGradingScaleAction, getGradingScalesAction } from '@/services/grading-scale/actions'
import { createEvaluationAction, updateEvaluationAction, lockEvaluationAction, unlockEvaluationAction, removeEvaluationAction, getEvaluationsAction } from '@/services/evaluation/actions'
import { saveGradeAction, getGradesByEvaluationAction } from '@/services/grade/actions'
import { saveSubjectAppreciationAction, getSubjectAppreciationsAction } from '@/services/subject-appreciation/actions'
import { createClassCouncilAction, updateClassCouncilAction, closeClassCouncilAction, reopenClassCouncilAction, getClassCouncilsAction } from '@/services/class-council/actions'
import { saveCouncilDecisionAction, getCouncilDecisionsAction } from '@/services/council-decision/actions'
import { publishReportCardAction, revokeReportCardAction, getReportCardsAction } from '@/services/report-card/actions'
import { createDiscountPolicyAction, updateDiscountPolicyAction, removeDiscountPolicyAction, getDiscountPoliciesAction } from '@/services/discount-policy/actions'
import { createFeeStructureAction, updateFeeStructureAction, removeFeeStructureAction, getFeeStructuresAction } from '@/services/fee-structure/actions'
import { createStudentFeeAction, applyStudentFeeDiscountAction, getStudentFeesAction } from '@/services/student-fee/actions'
import { setFeeInstallmentsAction, getFeeInstallmentsAction, getOverdueInstallmentsAction } from '@/services/fee-installment/actions'
import { recordPaymentAction, cancelPaymentAction, getPaymentsAction } from '@/services/payment/actions'
import { transferPaymentAllocationAction } from '@/services/payment-allocation/actions'
import { recordPaymentTransactionAction, reconcilePaymentTransactionAction, getPaymentTransactionsAction } from '@/services/payment-transaction/actions'
import { issueNumberRangeAction, consumeNumberRangeAction, getNumberRangesAction } from '@/services/number-range/actions'
import { createDisciplineIncidentAction, removeDisciplineIncidentAction, getDisciplineIncidentsAction } from '@/services/discipline-incident/actions'
import { createDisciplineSanctionAction, markSanctionGuardianNotifiedAction, getDisciplineSanctionsAction } from '@/services/discipline-sanction/actions'
import { createAnnouncementAction, publishAnnouncementAction, getAnnouncementsAction } from '@/services/announcement/actions'
import { markAnnouncementDeliveryReadAction, getAnnouncementDeliveriesAction } from '@/services/announcement-delivery/actions'
import { openCashSessionAction, closeCashSessionAction, getCashSessionsAction, getOpenCashSessionAction } from '@/services/cash-session/actions'
import { createExpenseCategoryAction, updateExpenseCategoryAction, removeExpenseCategoryAction, getExpenseCategoriesAction } from '@/services/expense-category/actions'
import { getDocumentsAction, updateDocumentTitleAction, removeDocumentAction } from '@/services/document/actions'
import { createExpenseAction, approveExpenseAction, rejectExpenseAction, markExpensePaidAction, removeExpenseAction, getExpensesAction, getTreasurySummaryAction } from '@/services/expense/actions'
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
  promoteClassroomAction,
  enrollStudentsInBulkAction,
  getEnrollmentsAction,
  getStudentEnrollmentsAction,
  // student-info (fiche élève : provenance, pièces, santé, notes)
  getStudentProfileDetailsAction,
  upsertStudentProfileDetailsAction,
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
  updateTeacherAction,
  removeTeacherAction,
  getTeachersAction,
  getVacataireHoursAction,
  // teacher-subject
  createTeacherSubjectAction,
  deleteTeacherSubjectAction,
  getTeacherSubjectsAction,
  // guardian
  createGuardianAction,
  updateGuardianAction,
  getGuardiansAction,
  getGuardianAction,
  // guardian-student
  createGuardianStudentAction,
  updateGuardianStudentAction,
  deleteGuardianStudentAction,
  getGuardianStudentsAction,
  // applicant
  createApplicantAction,
  updateApplicantAction,
  updateApplicantStatusAction,
  admitApplicantAction,
  getApplicantsAction,
  getApplicantAction,
  // student-exit
  createStudentExitAction,
  getStudentExitsAction,
  // import-batch
  previewImportBatchAction,
  applyImportBatchAction,
  cancelImportBatchAction,
  getImportBatchesAction,
  getImportBatchAction,
  // term
  createTermAction,
  updateTermAction,
  deleteTermAction,
  getTermsAction,
  // time-period
  createTimePeriodAction,
  updateTimePeriodAction,
  deleteTimePeriodAction,
  getTimePeriodsAction,
  // timetable-slot
  createTimetableSlotAction,
  updateTimetableSlotAction,
  removeTimetableSlotAction,
  getTimetableSlotsAction,
  // absence-justification
  createAbsenceJustificationAction,
  reviewAbsenceJustificationAction,
  getAbsenceJustificationsAction,
  // slot-exception
  createSlotExceptionAction,
  deleteSlotExceptionAction,
  getSlotExceptionsAction,
  // lesson-log
  createLessonLogAction,
  updateLessonLogAction,
  deleteLessonLogAction,
  getLessonLogsAction,
  // grading-scale
  createGradingScaleAction,
  updateGradingScaleAction,
  deleteGradingScaleAction,
  getGradingScalesAction,
  // evaluation
  createEvaluationAction,
  updateEvaluationAction,
  lockEvaluationAction,
  unlockEvaluationAction,
  removeEvaluationAction,
  getEvaluationsAction,
  // grade
  saveGradeAction,
  getGradesByEvaluationAction,
  // subject-appreciation
  saveSubjectAppreciationAction,
  getSubjectAppreciationsAction,
  // class-council
  createClassCouncilAction,
  updateClassCouncilAction,
  closeClassCouncilAction,
  reopenClassCouncilAction,
  getClassCouncilsAction,
  // council-decision
  saveCouncilDecisionAction,
  getCouncilDecisionsAction,
  // report-card
  publishReportCardAction,
  revokeReportCardAction,
  getReportCardsAction,
  // discount-policy
  createDiscountPolicyAction,
  updateDiscountPolicyAction,
  removeDiscountPolicyAction,
  getDiscountPoliciesAction,
  // fee-structure
  createFeeStructureAction,
  updateFeeStructureAction,
  removeFeeStructureAction,
  getFeeStructuresAction,
  // student-fee
  createStudentFeeAction,
  applyStudentFeeDiscountAction,
  getStudentFeesAction,
  // fee-installment
  setFeeInstallmentsAction,
  getFeeInstallmentsAction,
  getOverdueInstallmentsAction,
  // payment
  recordPaymentAction,
  cancelPaymentAction,
  getPaymentsAction,
  // payment-allocation
  transferPaymentAllocationAction,
  // payment-transaction
  recordPaymentTransactionAction,
  reconcilePaymentTransactionAction,
  getPaymentTransactionsAction,
  // cash-session
  openCashSessionAction,
  closeCashSessionAction,
  getCashSessionsAction,
  getOpenCashSessionAction,
  // expense-category
  createExpenseCategoryAction,
  updateExpenseCategoryAction,
  removeExpenseCategoryAction,
  getExpenseCategoriesAction,
  // document (l'envoi est une route HTTP multipart : POST /api/documents)
  getDocumentsAction,
  updateDocumentTitleAction,
  removeDocumentAction,
  // expense & treasury
  createExpenseAction,
  approveExpenseAction,
  rejectExpenseAction,
  markExpensePaidAction,
  removeExpenseAction,
  getExpensesAction,
  getTreasurySummaryAction,
  // number-range
  issueNumberRangeAction,
  consumeNumberRangeAction,
  getNumberRangesAction,
  // discipline-incident
  createDisciplineIncidentAction,
  removeDisciplineIncidentAction,
  getDisciplineIncidentsAction,
  // discipline-sanction
  createDisciplineSanctionAction,
  markSanctionGuardianNotifiedAction,
  getDisciplineSanctionsAction,
  // announcement
  createAnnouncementAction,
  publishAnnouncementAction,
  getAnnouncementsAction,
  // announcement-delivery
  markAnnouncementDeliveryReadAction,
  getAnnouncementDeliveriesAction,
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
