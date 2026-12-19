import { CURRENT_ENROLLMENT } from '@/services/enrollment/scope'

/** Identité d'un élève : lue sur sa personne, jamais sur le dossier. */
export const studentIdentitySelect = {
  firstName: true,
  lastName: true,
  sex: true,
  dateOfBirth: true,
  birthPlace: true,
  avatarUrl: true, // chemin storage relatif de la photo (jamais une URL)
} as const

export const studentSelect = {
  id: true,
  matricule: true,
  status: true,
  user: { select: studentIdentitySelect },
  // Inscription en cours (sans date de sortie ; une seule par élève et par année) — invalidée par les événements ENROLLMENT_*.
  enrollments: {
    where: CURRENT_ENROLLMENT,
    select: { id: true, classroom: { select: { id: true, name: true } } },
    take: 1,
  },
} as const
