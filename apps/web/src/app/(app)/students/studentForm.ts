import { optText, text, toDateInput, type Values } from '@/components/structure/values'
import type { GetStudentsDto } from '@/services/student'

type Student = GetStudentsDto[number]

/** « NOM Prénoms » : affichage d'un élève dans la liste et le dialogue. */
export function formatStudentName({ firstName, lastName }: Pick<Student, 'firstName' | 'lastName'>) {
  return `${lastName.toUpperCase()} ${firstName}`.trim()
}

/** Formulaire → entrée des actions élève. Un champ facultatif vide vaut null (jamais de valeur par défaut). */
export function toStudentInput(values: Values) {
  return {
    lastName: text(values.lastName),
    firstName: text(values.firstName),
    sex: (values.sex || null) as Student['sex'],
    dateOfBirth: optText(values.dateOfBirth),
    birthPlace: optText(values.birthPlace),
  }
}

/** Élève → valeurs du formulaire de modification. */
export function toStudentFormValues(student: Student): Values {
  return {
    lastName: student.lastName,
    firstName: student.firstName,
    sex: student.sex ?? '',
    // Les dates d'une action serveur arrivent en texte ISO (voir passation) : on normalise.
    dateOfBirth: student.dateOfBirth ? toDateInput(new Date(student.dateOfBirth)) : '',
    birthPlace: student.birthPlace ?? '',
  }
}
