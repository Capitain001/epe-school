'use client'

import { ChevronDown } from 'lucide-react'
import { useRef, useState } from 'react'
import { BUTTON_OUTLINE } from '@/components/app/ui'
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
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
  const [pending, setPending] = useState(false)
  const pendingRef = useRef(false)
  const selectedLabel =
    selected.length === 0
      ? 'Aucune fonction'
      : `${selected.length} fonction${selected.length > 1 ? 's' : ''} sélectionnée${selected.length > 1 ? 's' : ''}`

  async function updateFunction(name: PersonnelAssignableFunctionName, checked: boolean) {
    if (pendingRef.current || selected.includes(name) === checked) return

    const previousSelection = selected
    const nextSelection = checked
      ? [...selected, name]
      : selected.filter((entry) => entry !== name)

    pendingRef.current = true
    setPending(true)
    setSelected(nextSelection)
    setError(null)
    try {
      const response = await fetch('/api/members/functions', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ userId, functionNames: nextSelection }),
      })
      const body: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        const message =
          typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string'
            ? body.error
            : 'Impossible d’enregistrer les fonctions.'
        setSelected(previousSelection)
        setError(message)
        return
      }
    } catch {
      setSelected(previousSelection)
      setError('Connexion impossible. Réessayez.')
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }

  return (
    <div className="grid gap-3">
      <Popover>
        <PopoverTrigger
          type="button"
          aria-label={`Fonctions attribuées : ${selectedLabel}`}
          className={`${BUTTON_OUTLINE} w-full justify-between`}
          disabled={pending}
        >
          <span>{selectedLabel}</span>
          <ChevronDown aria-hidden className="size-4 shrink-0" />
        </PopoverTrigger>
        <PopoverContent align="start" className="max-w-[calc(100vw-2rem)]">
          <PopoverHeader>
            <PopoverTitle>Fonctions attribuées</PopoverTitle>
          </PopoverHeader>
          <fieldset className="grid gap-3">
            <legend className="sr-only">Fonctions attribuées</legend>
            {PERSONNEL_ASSIGNABLE_FUNCTION_NAMES.map((name) => (
              <div key={name} className="flex items-center justify-between gap-3">
                <span className="text-sm text-foreground">{name}</span>
                <Switch
                  aria-label={name}
                  checked={selected.includes(name)}
                  onCheckedChange={(checked) => void updateFunction(name, checked)}
                  disabled={pending}
                />
              </div>
            ))}
          </fieldset>
        </PopoverContent>
      </Popover>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {pending ? <p role="status" className="text-sm text-muted-foreground">Enregistrement…</p> : null}
    </div>
  )
}
