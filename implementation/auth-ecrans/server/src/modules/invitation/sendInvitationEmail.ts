import 'server-only'

type InvitationEmail = { email: string; url: string; schoolId: string }

/** À brancher sur un fournisseur mail. Retourne false tant qu'aucun envoi n'a lieu. */
export async function sendInvitationEmail(_invitation: InvitationEmail) {
  return false
}
