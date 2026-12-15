import { useState, type FormEvent } from 'react'
import { buttonClass, dangerLinkClass, Field, FormError, inputClass } from '@epe/client/ui'
import type { createApi } from '../lib/api'
import { excludeExistingNames, parseNameList, SUBJECT_PRESETS } from '../lib/schoolStructure'
import { dataOf, expectData, useActionRunner, useApiData } from '../lib/useApiData'

type Api = ReturnType<typeof createApi>

/** Matières enseignées et salles de l'école. */
export function SubjectsScreen({ api }: { api: Api }) {
  const subjects = useApiData(() => api.getSubjectsAction(), [api])
  const rooms = useApiData(() => api.getRoomsAction(), [api])
  const subjectRows = dataOf(subjects.result)
  const roomRows = dataOf(rooms.result)
  const writer = useActionRunner()
  const [text, setText] = useState('')
  const [roomForm, setRoomForm] = useState({ name: '', capacity: '' })

  const existing = (subjectRows ?? []).map((s) => s.name)
  const missingPresets = excludeExistingNames([...SUBJECT_PRESETS], existing)

  async function addSubjects(names: string[]) {
    const toAdd = excludeExistingNames(names, existing)
    if (toAdd.length === 0) return
    const ok = await writer.run(async () => {
      for (const name of toAdd) expectData(await api.createSubjectAction({ name }))
    })
    subjects.reload()
    if (ok) setText('')
  }

  async function removeSubject(subjectId: string) {
    if (await writer.run(async () => expectData(await api.deleteSubjectAction({ subjectId })))) subjects.reload()
  }

  async function addRoom(event: FormEvent) {
    event.preventDefault()
    const capacity = roomForm.capacity ? Number(roomForm.capacity) : null
    if (await writer.run(async () => expectData(await api.createRoomAction({ name: roomForm.name, capacity })))) {
      setRoomForm({ name: '', capacity: '' })
      rooms.reload()
    }
  }

  async function removeRoom(roomId: string) {
    if (await writer.run(async () => expectData(await api.deleteRoomAction({ roomId })))) rooms.reload()
  }

  return (
    <div className="space-y-10">
      <FormError message={writer.error} />

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Matières</h2>
        {subjectRows && subjectRows.length === 0 && <p className="text-sm text-[var(--muted)]">Aucune matière pour l’instant.</p>}
        {missingPresets.length > 0 && (
          <div className="space-y-2">
            <button className={buttonClass} disabled={writer.busy} onClick={() => addSubjects(missingPresets)}>
              Ajouter les matières usuelles ({missingPresets.length})
            </button>
            <p className="text-xs text-[var(--muted)]">{missingPresets.join(', ')}</p>
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); addSubjects(parseNameList(text)) }} className="flex items-end gap-3">
          <div className="flex-1">
            <Field label="Autres matières (séparées par une virgule ou un retour à la ligne)">
              <input className={inputClass} value={text} onChange={(e) => setText(e.target.value)} />
            </Field>
          </div>
          <button className={buttonClass} disabled={writer.busy || !text.trim()}>Ajouter</button>
        </form>
        {subjectRows && subjectRows.length > 0 && (
          <table className="w-full text-sm">
            <tbody>
              {subjectRows.map((subject) => (
                <tr key={subject.id} className="border-t border-[var(--border)]">
                  <td className="py-2">{subject.name}</td>
                  <td className="text-right">
                    <button className={dangerLinkClass} disabled={writer.busy} onClick={() => removeSubject(subject.id)}>Supprimer</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Salles</h2>
        <form onSubmit={addRoom} className="flex flex-wrap items-end gap-4">
          <Field label="Nom">
            <input className={inputClass} value={roomForm.name} onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })} required />
          </Field>
          <Field label="Capacité (facultatif)">
            <input className={inputClass} type="number" min={1} value={roomForm.capacity} onChange={(e) => setRoomForm({ ...roomForm, capacity: e.target.value })} />
          </Field>
          <button className={buttonClass} disabled={writer.busy}>Ajouter la salle</button>
        </form>
        {roomRows && roomRows.length === 0 && <p className="text-sm text-[var(--muted)]">Aucune salle. Facultatif : une classe peut avoir sa salle fixe, sinon laissez vide.</p>}
        {roomRows && roomRows.length > 0 && (
          <table className="w-full text-sm">
            <tbody>
              {roomRows.map((room) => (
                <tr key={room.id} className="border-t border-[var(--border)]">
                  <td className="py-2">{room.name}</td>
                  <td className="text-[var(--muted)]">{room.capacity ? `${room.capacity} places` : ''}</td>
                  <td className="text-right">
                    <button className={dangerLinkClass} disabled={writer.busy} onClick={() => removeRoom(room.id)}>Supprimer</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
