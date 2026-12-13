export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

// Matricule (généré à l'admission), userId (compte élève) et schoolId (session) ne viennent jamais du formulaire.
export type CreateStudentData = Pick<
  Prisma.StudentUncheckedCreateInput,
  'firstName' | 'lastName' | 'sex' | 'dateOfBirth' | 'birthPlace'
>
export type UpdateStudentData = Partial<CreateStudentData> & Pick<Prisma.StudentUncheckedUpdateInput, 'status'>
