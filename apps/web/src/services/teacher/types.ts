export * from './generated.types'

// Un enseignant est un compte (User) rattaché à l'école : pas de Create…Data Prisma direct.
export type CreateTeacherData = {
  firstName: string
  lastName: string
  email: string
}
