import { Avatar } from '@epe/ui'
import { useAvatarSrc } from '../../lib/avatars'
import type { AvatarVariant } from '../../lib/avatarRules'

/** Photo de l'élève (miniature en liste, version complète dans la fiche) ; initiales tant qu'elle n'est pas là. */
export function StudentAvatar({ name, path, size = 28, variant = 'thumb' }: { name: string; path: string | null | undefined; size?: number; variant?: AvatarVariant }) {
  return <Avatar name={name} size={size} src={useAvatarSrc(path, variant)} />
}
