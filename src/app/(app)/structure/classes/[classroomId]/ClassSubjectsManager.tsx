'use client'

import EntityManager from '@/components/structure/EntityManager'
import { optNum, num } from '@/components/structure/values'
import {
  createClassSubjectAction,
  deleteClassSubjectAction,
  updateClassSubjectAction,
  type GetClassSubjectsDto,
} from '@/services/class-subject'
import type { GetSubjectsDto } from '@/services/subject'

export default function ClassSubjectsManager({
  classroomId,
  classSubjects,
  subjects,
}: {
  classroomId: string
  classSubjects: GetClassSubjectsDto
  subjects: GetSubjectsDto
}) {
  const used = new Set(classSubjects.map((item) => item.subjectId))
  const available = subjects.filter((subject) => !used.has(subject.id))

  return (
    <EntityManager
      title="Matières de la classe"
      singular="une matière"
      emptyText="Aucune matière n’est encore rattachée à cette classe."
      items={classSubjects}
      columns={[
        { header: 'Matière', cell: (i) => (i.subject.code ? `${i.subject.name} (${i.subject.code})` : i.subject.name) },
        { header: 'Coefficient', cell: (i) => String(i.coefficient), className: 'text-muted-foreground' },
        { header: 'Heures / semaine', cell: (i) => (i.hoursPerWeek ? `${i.hoursPerWeek} h` : '—'), className: 'text-muted-foreground' },
      ]}
      fields={[
        { name: 'subjectId', label: 'Matière', type: 'select', required: true, createOnly: true, options: available.map((s) => ({ value: s.id, label: s.name })) },
        { name: 'coefficient', label: 'Coefficient (1 par défaut)', type: 'number', min: 0.01, step: 0.5 },
        { name: 'hoursPerWeek', label: 'Heures par semaine', type: 'number', min: 0.5, step: 0.5 },
      ]}
      describe={(item) => ({
        title: item.subject.code ? `${item.subject.name} (${item.subject.code})` : item.subject.name,
        subtitle: `Coefficient ${item.coefficient}${item.hoursPerWeek ? ` · ${item.hoursPerWeek} h par semaine` : ''}`,
      })}
      toValues={(item) => ({ coefficient: String(item.coefficient), hoursPerWeek: item.hoursPerWeek ? String(item.hoursPerWeek) : '' })}
      onCreate={(v) =>
        createClassSubjectAction({
          classroomId,
          subjectId: v.subjectId,
          ...(v.coefficient ? { coefficient: num(v.coefficient) } : {}),
          hoursPerWeek: optNum(v.hoursPerWeek),
        })
      }
      onUpdate={(id, v) =>
        updateClassSubjectAction({
          classSubjectId: id,
          data: { ...(v.coefficient ? { coefficient: num(v.coefficient) } : {}), hoursPerWeek: optNum(v.hoursPerWeek) },
        })
      }
      onDelete={(id) => deleteClassSubjectAction({ classSubjectId: id })}
    />
  )
}
