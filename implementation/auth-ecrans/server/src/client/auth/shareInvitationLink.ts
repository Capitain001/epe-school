export function buildInvitationShareData(url: string) {
  return { title: 'Invitation', text: 'Rejoignez notre école avec ce lien (valable 7 jours) :', url }
}

type ShareDeps = {
  share?: (data: ReturnType<typeof buildInvitationShareData>) => Promise<unknown> // navigator.share ou @capacitor/share
  copy: (text: string) => Promise<void>
}

export async function shareInvitationLink(url: string, { share, copy }: ShareDeps) {
  if (!share) {
    await copy(url)
    return 'copied' as const
  }
  try {
    await share(buildInvitationShareData(url))
    return 'shared' as const
  } catch (error) {
    if ((error as Error).name === 'AbortError') return 'cancelled' as const
    await copy(url)
    return 'copied' as const
  }
}
