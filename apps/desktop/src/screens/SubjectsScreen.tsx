import { useState, type FormEvent } from 'react'
import { Badge, EmptyState, Field, FormError, Icon, SearchInput, buttonClass, dangerLinkClass, inputClass, secondaryButtonClass } from '@epe/client/ui'
import { LoadingList, OfflineNotice } from '../components/states'
import { matchesQuery } from '@epe/client/search'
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
  const [filter, setFilter] = useState('')

  const existing = (subjectRows ?? []).map((s) => s.name)
  const missingPresets = excludeExistingNames([...SUBJECT_PRESETS], existing)

  async function addSubjects(names: string[]) {
    const toAdd = excludeExistingNames(names, existing)
    if (toAdd.length === 0) return
    const ok = await writer.run(async () => {
      for (const name of toAdd) expectData(await api.createSubjectAction({ name }))
    }, toAdd.length > 1 ? `${toAdd.length} matières ajoutées` : 'Matière ajoutée')
    subjects.reload()
    if (ok) setText('')
  }

  async function removeSubject(subjectId: string) {
    if (await writer.run(async () => expectData(await api.deleteSubjectAction({ subjectId })), 'Matière supprimée')) subjects.reload()
  }

  async function addRoom(event: FormEvent) {
    event.preventDefault()
    const capacity = roomForm.capacity ? Number(roomForm.capacity) : null
    if (await writer.run(async () => expectData(await api.createRoomAction({ name: roomForm.name, capacity })), 'Salle ajoutée')) {
      setRoomForm({ name: '', capacity: '' })
      rooms.reload()
    }
  }

  async function removeRoom(roomId: string) {
    if (await writer.run(async () => expectData(await api.deleteRoomAction({ roomId })), 'Salle supprimée')) rooms.reload()
  }

  return (
    <div className="space-y-10">
      <FormError message={writer.error} />
      {(subjects.offline || rooms.offline) && <OfflineNotice onRetry={() => { subjects.reload(); rooms.reload() }} />}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            Matières {subjectRows && subjectRows.length > 0 && <Badge>{subjectRows.length}</Badge>}
          </h2>
          {subjectRows && subjectRows.length > 6 && <SearchInput value={filter} onChange={setFilter} placeholder="Filtrer les matières" />}
        </div>
        {!subjectRows && subjects.loading && <LoadingList rows={3} />}
        {subjectRows && subjectRows.length === 0 && (
          <EmptyState icon="book" title="Aucune matière" hint="Ajoutez les matières usuelles en un clic, ou saisissez les vôtres." />
        )}
        {missingPresets.length > 0 && (
          <div className="space-y-2">
            <button className={secondaryButtonClass} disabled={writer.busy} onClick={() => addSubjects(missingPresets)}>
              <Icon name="plus" />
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
              {subjectRows.filter((subject) => matchesQuery(filter, subject.name)).map((subject) => (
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
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          Salles {roomRows && roomRows.length > 0 && <Badge>{roomRows.length}</Badge>}
        </h2>
        <form onSubmit={addRoom} className="flex flex-wrap items-end gap-4">
          <Field label="Nom">
            <input className={inputClass} value={roomForm.name} onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })} required />
          </Field>
          <Field label="Capacité (facultatif)">
            <input className={inputClass} type="number" min={1} value={roomForm.capacity} onChange={(e) => setRoomForm({ ...roomForm, capacity: e.target.value })} />
          </Field>
          <button className={buttonClass} disabled={writer.busy}>Ajouter la salle</button>
        </form>
        {roomRows && roomRows.length === 0 && (
          <EmptyState icon="classes" title="Aucune salle" hint="Facultatif : une classe peut avoir sa salle fixe, sinon laissez vide." />
        )}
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
