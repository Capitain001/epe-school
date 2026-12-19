import { useEffect, useRef, useState } from 'react'
import { ConfirmDialog, dangerLinkClass, FormError, linkButtonClass, Avatar } from '@epe/ui'
import { removeStudentPhoto, uploadStudentPhoto } from '../../lib/avatars'
import { useActionRunner } from '../../lib/useApiData'
import { StudentAvatar } from './StudentAvatar'

const ACCEPT = 'image/jpeg,image/png,image/webp'

/**
 * Photo de l'élève dans la fiche. Dossier existant : l'envoi est immédiat. Nouvelle admission (`studentId` absent) :
 * la photo choisie est gardée (`pending`) et envoyée par le parent une fois l'élève créé.
 */
export function PhotoField({
  studentId,
  name,
  path,
  pending,
  onPick,
  onChanged,
}: {
  studentId?: string
  name: string
  path?: string | null
  pending?: File | null
  onPick?: (file: File | null) => void
  onChanged?: () => void
}) {
  const writer = useActionRunner()
  const input = useRef<HTMLInputElement>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)

  useEffect(() => {
    if (!pending) return setPreview(null)
    const url = URL.createObjectURL(pending)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [pending])

  async function choose(file: File | undefined) {
    if (input.current) input.current.value = '' // permet de rechoisir le même fichier
    if (!file) return
    if (!studentId) return onPick?.(file)
    const done = await writer.run(() => uploadStudentPhoto(studentId, file), 'Photo enregistrée')
    if (done) onChanged?.()
  }

  async function remove() {
    if (!studentId) return
    const done = await writer.run(() => removeStudentPhoto(studentId), 'Photo retirée')
    setConfirmRemove(false)
    if (done) onChanged?.()
  }

  const hasPhoto = studentId ? !!path : !!pending
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-4">
        {preview ? <Avatar name={name} size={72} src={preview} /> : <StudentAvatar name={name} path={path} size={72} variant="full" />}
        <div className="space-y-1 text-sm">
          <div className="flex items-center gap-3">
            <button type="button" className={linkButtonClass} onClick={() => input.current?.click()} disabled={writer.busy}>
              {hasPhoto ? 'Changer la photo' : 'Ajouter une photo'}
            </button>
            {hasPhoto && (
              <button type="button" className={dangerLinkClass} onClick={() => (studentId ? setConfirmRemove(true) : onPick?.(null))} disabled={writer.busy}>
                Retirer
              </button>
            )}
          </div>
          <p className="text-xs text-[var(--muted)]">{studentId ? 'Recadrée en carré, au centre.' : 'Envoyée à l’admission, recadrée en carré.'}</p>
        </div>
        <input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={(e) => choose(e.target.files?.[0])} />
      </div>
      <FormError message={writer.error} />
      {confirmRemove && (
        <ConfirmDialog title="Retirer la photo ?" message="Les initiales remplaceront la photo dans les listes." confirmLabel="Retirer" busy={writer.busy} onConfirm={remove} onCancel={() => setConfirmRemove(false)} />
      )}
    </div>
  )
}
