// Lecture du corps multipart d'un envoi de photo (transport seulement : la validation de contenu est dans le module).
import { AVATAR_MAX_BYTES, AVATAR_SIZES, type AvatarSize } from '../../services/user/avatar.policy.ts'

const MAX_REQUEST_BYTES = AVATAR_MAX_BYTES.full + AVATAR_MAX_BYTES.thumb + 50_000

export type PhotoForm = { files: Record<AvatarSize, Uint8Array> } | { error: string; status: 400 | 413 }

export async function readPhotoForm(request: Request): Promise<PhotoForm> {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_REQUEST_BYTES) return { error: 'Image trop lourde', status: 413 }
  const form = await request.formData().catch(() => null)
  if (!form) return { error: 'Requête invalide', status: 400 }

  const files = {} as Record<AvatarSize, Uint8Array>
  for (const size of AVATAR_SIZES) {
    const file = form.get(size)
    if (!(file instanceof File)) return { error: 'Photo manquante', status: 400 }
    if (file.size > AVATAR_MAX_BYTES[size]) return { error: 'Image trop lourde', status: 413 }
    files[size] = new Uint8Array(await file.arrayBuffer())
  }
  return { files }
}
