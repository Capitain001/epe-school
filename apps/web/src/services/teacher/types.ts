export * from './generated.types'

// Un enseignant est un compte (User) rattaché à l'école : pas de Create…Data Prisma direct.
export type CreateTeacherData = {
  firstName: string
  lastName: string
  email: string
  /** GENERATED : mot de passe aléatoire rendu une fois ; FIXED : mot de passe défini par l'école. */
  passwordMode: 'GENERATED' | 'FIXED'
  password?: string
}
