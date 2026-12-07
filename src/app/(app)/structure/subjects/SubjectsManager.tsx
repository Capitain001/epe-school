'use client'

import EntityManager from '@/components/structure/EntityManager'
import { flag, optText, text } from '@/components/structure/values'
import { createSubjectAction, deleteSubjectAction, updateSubjectAction, type GetSubjectsDto } from '@/services/subject'

export default function SubjectsManager({ subjects }: { subjects: GetSubjectsDto }) {
  return (
    <EntityManager
      title="Matières"
      singular="une matière"
      emptyText="Aucune matière n’a encore été créée."
      items={subjects}
      columns={[
        { header: 'Matière', cell: (s) => s.name },
        { header: 'Code', cell: (s) => s.code ?? '—', className: 'text-muted-foreground' },
        { header: 'Type', cell: (s) => (s.isOptional ? 'Optionnelle' : 'Obligatoire'), className: 'text-muted-foreground' },
      ]}
      fields={[
        { name: 'name', label: 'Nom (ex. Mathématiques)', required: true, maxLength: 100 },
        { name: 'code', label: 'Code (ex. MATH)', maxLength: 20 },
        { name: 'isOptional', label: 'Matière optionnelle', type: 'checkbox' },
      ]}
      describe={(subject) => ({
        title: subject.name,
        subtitle: [subject.code, subject.isOptional ? 'Optionnelle' : null].filter(Boolean).join(' · ') || undefined,
      })}
      toValues={(subject) => ({ name: subject.name, code: subject.code ?? '', isOptional: subject.isOptional ? 'true' : '' })}
      onCreate={(v) => createSubjectAction({ name: text(v.name), code: optText(v.code), isOptional: flag(v.isOptional) })}
      onUpdate={(id, v) => updateSubjectAction({ subjectId: id, data: { name: text(v.name), code: optText(v.code), isOptional: flag(v.isOptional) } })}
      onDelete={(id) => deleteSubjectAction({ subjectId: id })}
    />
  )
}
