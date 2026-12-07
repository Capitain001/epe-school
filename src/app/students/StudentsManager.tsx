'use client'

import EntityManager from '@/components/structure/EntityManager'
import { optText, text, toDateInput } from '@/components/structure/values'
import { SEX_LABEL } from '@/services/student/constants'
import { createStudentAction, removeStudentAction, updateStudentAction, type GetStudentsDto } from '@/services/student'

type Sex = keyof typeof SEX_LABEL

export default function StudentsManager({ students }: { students: GetStudentsDto }) {
  const data = (v: Record<string, string>) => ({
    lastName: text(v.lastName),
    firstName: text(v.firstName),
    sex: (v.sex || 'MALE') as Sex,
    dateOfBirth: optText(v.dateOfBirth),
    birthPlace: optText(v.birthPlace),
  })

  return (
    <EntityManager
      title="Liste des élèves"
      singular="un élève"
      emptyText="Aucun élève n’a encore été inscrit."
      items={students}
      fields={[
        { name: 'lastName', label: 'Nom', required: true, maxLength: 100 },
        { name: 'firstName', label: 'Prénoms', required: true, maxLength: 100 },
        {
          name: 'sex',
          label: 'Sexe',
          type: 'select',
          required: true,
          options: Object.entries(SEX_LABEL).map(([value, label]) => ({ value, label })),
        },
        { name: 'dateOfBirth', label: 'Date de naissance', type: 'date' },
        { name: 'birthPlace', label: 'Lieu de naissance', maxLength: 100 },
      ]}
      describe={(student) => ({
        title: `${student.lastName.toUpperCase()} ${student.firstName}`,
        subtitle: [student.matricule, student.enrollments[0]?.classroom.name ?? 'Sans classe'].join(' · '),
      })}
      toValues={(student) => ({
        lastName: student.lastName,
        firstName: student.firstName,
        sex: student.sex,
        dateOfBirth: student.dateOfBirth ? toDateInput(student.dateOfBirth) : '',
        birthPlace: student.birthPlace ?? '',
      })}
      onCreate={(v) => createStudentAction(data(v))}
      onUpdate={(id, v) => updateStudentAction({ studentId: id, data: data(v) })}
      onDelete={(id) => removeStudentAction({ studentId: id })}
    />
  )
}
