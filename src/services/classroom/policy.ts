/** Une classe qui contient des élèves inscrits ne peut pas être retirée. */
export function canRemoveClassroom(enrollmentCount: number) {
  return enrollmentCount === 0
}
