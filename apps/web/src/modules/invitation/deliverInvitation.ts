export type InvitationDelivery = {
  email: string
  link: string
  schoolName: string
  role: string
}

export type InvitationChannel = (delivery: InvitationDelivery) => Promise<void>

export const manualChannel: InvitationChannel = async () => {}

export async function deliverInvitation(
  delivery: InvitationDelivery,
  channels: InvitationChannel[] = [manualChannel],
) {
  await Promise.all(channels.map((send) => send(delivery)))
}
