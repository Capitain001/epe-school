'use client'
import { useState, type FormEvent } from 'react'

/** Gère attente et erreur d'une action déclenchée par formulaire ou bouton. */
export function useSubmitAction() {
  const [error, setError] = useState<string | null>(null)
  const [isPending, setIsPending] = useState(false)

  async function run(action: () => Promise<void>) {
    setError(null)
    setIsPending(true)
    try {
      await action()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Une erreur est survenue')
    } finally {
      setIsPending(false)
    }
  }

  function submit(action: (form: FormData) => Promise<void>) {
    return (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      const form = new FormData(event.currentTarget)
      void run(() => action(form))
    }
  }

  return { error, isPending, run, submit }
}
