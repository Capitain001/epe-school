// Graphe d'invalidation métier. Les événements seront ajoutés avec les services.
import { CACHE_LIFE, createInvalidators } from "./engine";
import { CACHE } from "./key";
import { ACADEMIC_YEAR_GRAPH } from "@/services/academic-year/cache";
import { TERM_GRAPH } from "@/services/term/cache";
import { CYCLE_GRAPH } from "@/services/cycle/cache";
import { GRADE_LEVEL_GRAPH } from "@/services/grade-level/cache";
import { SERIES_GRAPH } from "@/services/series/cache";
import { SUBJECT_GRAPH } from "@/services/subject/cache";
import { ROOM_GRAPH } from "@/services/room/cache";
import { CLASSROOM_GRAPH } from "@/services/classroom/cache";
import { CLASS_SUBJECT_GRAPH } from "@/services/class-subject/cache";
import { STUDENT_GRAPH } from "@/services/student/cache";
import { STUDENT_INFO_GRAPH } from "@/services/student-info/cache";
import { ENROLLMENT_GRAPH } from "@/services/enrollment/cache";
import { TEACHER_GRAPH } from "@/services/teacher/cache";
import { TEACHER_SUBJECT_GRAPH } from "@/services/teacher-subject/cache";
import { GUARDIAN_GRAPH } from "@/services/guardian/cache";
import { GUARDIAN_STUDENT_GRAPH } from "@/services/guardian-student/cache";
import { APPLICANT_GRAPH } from "@/services/applicant/cache";
import { STUDENT_EXIT_GRAPH } from "@/services/student-exit/cache";
import { IMPORT_BATCH_GRAPH } from "@/services/import-batch/cache";
import { TIME_PERIOD_GRAPH } from "@/services/time-period/cache";
import { TIMETABLE_SLOT_GRAPH } from "@/services/timetable-slot/cache";
import { ABSENCE_JUSTIFICATION_GRAPH } from "@/services/absence-justification/cache";
import { SLOT_EXCEPTION_GRAPH } from "@/services/slot-exception/cache";
import { LESSON_LOG_GRAPH } from "@/services/lesson-log/cache";
import { GRADING_SCALE_GRAPH } from "@/services/grading-scale/cache";
import { EVALUATION_GRAPH } from "@/services/evaluation/cache";
import { GRADE_GRAPH } from "@/services/grade/cache";
import { SUBJECT_APPRECIATION_GRAPH } from "@/services/subject-appreciation/cache";
import { CLASS_COUNCIL_GRAPH } from "@/services/class-council/cache";
import { COUNCIL_DECISION_GRAPH } from "@/services/council-decision/cache";
import { REPORT_CARD_GRAPH } from "@/services/report-card/cache";
import { DISCOUNT_POLICY_GRAPH } from "@/services/discount-policy/cache";
import { FEE_STRUCTURE_GRAPH } from "@/services/fee-structure/cache";
import { STUDENT_FEE_GRAPH } from "@/services/student-fee/cache";
import { FEE_INSTALLMENT_GRAPH } from "@/services/fee-installment/cache";
import { PAYMENT_GRAPH } from "@/services/payment/cache";
import { PAYMENT_ALLOCATION_GRAPH } from "@/services/payment-allocation/cache";
import { PAYMENT_TRANSACTION_GRAPH } from "@/services/payment-transaction/cache";
import { NUMBER_RANGE_GRAPH } from "@/services/number-range/cache";
import { DISCIPLINE_INCIDENT_GRAPH } from "@/services/discipline-incident/cache";
import { DISCIPLINE_SANCTION_GRAPH } from "@/services/discipline-sanction/cache";
import { ANNOUNCEMENT_GRAPH } from "@/services/announcement/cache";
import { ANNOUNCEMENT_DELIVERY_GRAPH } from "@/services/announcement-delivery/cache";
import { CASH_SESSION_GRAPH } from "@/services/cash-session/cache";
import { EXPENSE_CATEGORY_GRAPH } from "@/services/expense-category/cache";
import { EXPENSE_GRAPH } from "@/services/expense/cache";
import { DOCUMENT_GRAPH } from "@/services/document/cache";

export { CACHE };

export const CACHE_GRAPH = {
  ...ACADEMIC_YEAR_GRAPH,
  ...TERM_GRAPH,
  ...CYCLE_GRAPH,
  ...GRADE_LEVEL_GRAPH,
  ...SERIES_GRAPH,
  ...SUBJECT_GRAPH,
  ...ROOM_GRAPH,
  ...CLASSROOM_GRAPH,
  ...CLASS_SUBJECT_GRAPH,
  ...STUDENT_GRAPH,
  ...STUDENT_INFO_GRAPH,
  ...ENROLLMENT_GRAPH,
  ...TEACHER_GRAPH,
  ...TEACHER_SUBJECT_GRAPH,
  ...GUARDIAN_GRAPH,
  ...GUARDIAN_STUDENT_GRAPH,
  ...APPLICANT_GRAPH,
  ...STUDENT_EXIT_GRAPH,
  ...IMPORT_BATCH_GRAPH,
  ...TIME_PERIOD_GRAPH,
  ...TIMETABLE_SLOT_GRAPH,
  ...ABSENCE_JUSTIFICATION_GRAPH,
  ...SLOT_EXCEPTION_GRAPH,
  ...LESSON_LOG_GRAPH,
  ...GRADING_SCALE_GRAPH,
  ...EVALUATION_GRAPH,
  ...GRADE_GRAPH,
  ...SUBJECT_APPRECIATION_GRAPH,
  ...CLASS_COUNCIL_GRAPH,
  ...COUNCIL_DECISION_GRAPH,
  ...REPORT_CARD_GRAPH,
  ...DISCOUNT_POLICY_GRAPH,
  ...FEE_STRUCTURE_GRAPH,
  ...STUDENT_FEE_GRAPH,
  ...FEE_INSTALLMENT_GRAPH,
  ...PAYMENT_GRAPH,
  ...PAYMENT_ALLOCATION_GRAPH,
  ...PAYMENT_TRANSACTION_GRAPH,
  ...NUMBER_RANGE_GRAPH,
  ...DISCIPLINE_INCIDENT_GRAPH,
  ...DISCIPLINE_SANCTION_GRAPH,
  ...ANNOUNCEMENT_GRAPH,
  ...ANNOUNCEMENT_DELIVERY_GRAPH,
  ...CASH_SESSION_GRAPH,
  ...EXPENSE_CATEGORY_GRAPH,
  ...EXPENSE_GRAPH,
  ...DOCUMENT_GRAPH,
} as const;

export const { invalidateCache, invalidateEvent } = createInvalidators(
  CACHE,
  CACHE_GRAPH
);

export { CACHE_LIFE };
export type { CacheLifeProfile } from "./engine";
