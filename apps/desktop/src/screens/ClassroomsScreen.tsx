import { useEffect, useState } from 'react'
import type { createApi } from '../lib/api'
import { NetworkError } from '@epe/rpc'
import { hasData } from '@epe/types'
import { linkButtonClass, Page } from '../ui'

type Api = ReturnType<typeof createApi>
type Rows = Awaited<ReturnType<Api['getClassroomsAction']>>

type Props = { api: Api; onOpenAttendance: () => void; onLogout: () => void }

export function ClassroomsScreen({ api, onOpenAttendance, onLogout }: Props) {
  const [rows, setRows] = useState<Rows | null>(null)
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    let cancelled = false
    api.getClassroomsAction().then(
      (res) => !cancelled && setRows(res),
      (error) => !cancelled && setOffline(error instanceof NetworkError),
    )
    return () => { cancelled = true }
  }, [api])

  return (
    <Page title="Classes" actions={
      <div className="flex gap-4">
        <button className={linkButtonClass} onClick={onOpenAttendance}>Appel</button>
        <button className={linkButtonClass} onClick={onLogout}>Se déconnecter</button>
      </div>
    }>
      {offline && <p className="text-sm text-[var(--muted)]">Serveur injoignable.</p>}
      {rows && 'error' in rows && <p className="text-sm text-red-600">{rows.error}</p>}
      {rows && hasData(rows) && (
        <table className="w-full text-sm">
          <thead className="text-left text-[var(--muted)]">
            <tr><th className="py-2 font-normal">Classe</th><th className="font-normal">Niveau</th><th className="text-right font-normal">Effectif</th></tr>
          </thead>
          <tbody>
            {rows.data.map((c) => (
              <tr key={c.id} className="border-t border-[var(--border)]">
                <td className="py-2">{c.name}</td>
                <td>{c.gradeLevel.name}</td>
                <td className="text-right">{c._count.enrollments}{c.maxStudents ? ` / ${c.maxStudents}` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Page>
  )
}
