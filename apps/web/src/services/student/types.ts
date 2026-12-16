export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

// Identité saisie à l'admission (portée par la personne). Matricule (généré), userId et schoolId ne viennent jamais du formulaire.
export type CreateStudentData = Pick<
  Prisma.UserUncheckedCreateInput,
  'firstName' | 'lastName' | 'sex' | 'dateOfBirth' | 'birthPlace'
>
export type UpdateStudentData = Partial<CreateStudentData> & Pick<Prisma.StudentUncheckedUpdateInput, 'status'>
