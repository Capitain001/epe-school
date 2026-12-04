'use client'

import { useState } from 'react'
import {
  PERSONNEL_ASSIGNABLE_FUNCTION_NAMES,
  type PersonnelAssignableFunctionName,
} from '@/services/user-function/policy'

type Props = {
  userId: string
  functionNames: PersonnelAssignableFunctionName[]
}

export default function MemberFunctionAssignment({ userId, functionNames }: Props) {
  const [selected, setSelected] = useState(functionNames)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [pending, setPending] = useState(false)

  function toggle(name: PersonnelAssignableFunctionName) {
    setSelected((current) =>
      current.includes(name) ? current.filter((entry) => entry !== name) : [...current, name],
    )
    setSaved(false)
  }

  async function save() {
    setPending(true)
    setError(null)
    setSaved(false)
    try {
      const response = await fetch('/api/members/functions', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ userId, functionNames: selected }),
      })
      const body: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        const message =
          typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string'
            ? body.error
            : 'Impossible d’enregistrer les fonctions.'
        setError(message)
        return
      }
      setSaved(true)
    } catch {
      setError('Connexion impossible. Réessayez.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="grid gap-3">
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium text-foreground">Fonctions attribuées</legend>
        {PERSONNEL_ASSIGNABLE_FUNCTION_NAMES.map((name) => (
          <label key={name} className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={selected.includes(name)}
              onChange={() => toggle(name)}
              disabled={pending}
            />
            {name}
          </label>
        ))}
      </fieldset>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {saved ? <p role="status" className="text-sm text-muted-foreground">Modifications enregistrées.</p> : null}
      <button
        type="button"
        className="inline-flex h-9 items-center justify-center rounded-xs bg-foreground px-3 text-sm font-medium text-background disabled:pointer-events-none disabled:opacity-50"
        disabled={pending}
        onClick={() => void save()}
      >
        {pending ? 'Enregistrement…' : 'Enregistrer'}
      </button>
    </div>
  )
}
