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
import { ENROLLMENT_GRAPH } from "@/services/enrollment/cache";
import { TEACHER_GRAPH } from "@/services/teacher/cache";
import { TIMETABLE_SLOT_GRAPH } from "@/services/timetable-slot/cache";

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
  ...ENROLLMENT_GRAPH,
  ...TEACHER_GRAPH,
  ...TIMETABLE_SLOT_GRAPH,
} as const;

export const { invalidateCache, invalidateEvent } = createInvalidators(
  CACHE,
  CACHE_GRAPH
);

export { CACHE_LIFE };
export type { CacheLifeProfile } from "./engine";
