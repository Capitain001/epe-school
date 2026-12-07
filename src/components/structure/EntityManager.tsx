'use client'

// Liste + formulaire d'ajout + modification en ligne + suppression, pour une entité de structure.
// Les pages passent les actions serveur ; les conversions formulaire → entrée vivent dans le wrapper client.
import { useRouter } from 'next/navigation'
import { useId, useState, useTransition, type ReactNode } from 'react'
import { Field, FormError } from '@/components/auth/Field'
import type { Values } from './values'

export type FieldSpec = {
  name: string
  label: string
  type?: 'text' | 'number' | 'date' | 'select' | 'checkbox'
  required?: boolean
  maxLength?: number
  min?: number
  step?: number
  options?: { value: string; label: string }[] // select
  emptyLabel?: string // select facultatif : libellé de « aucune valeur »
  createOnly?: boolean // non modifiable après création
}

type ActionResult = { error?: string } | { data: unknown }

type Props<T extends { id: string }> = {
  title: string
  singular: string // « une matière »
  emptyText: string
  items: T[]
  fields: FieldSpec[]
  describe: (item: T) => { title: string; subtitle?: string }
  toValues: (item: T) => Values
  onCreate: (values: Values) => Promise<ActionResult>
  onUpdate: (id: string, values: Values) => Promise<ActionResult>
  onDelete: (id: string) => Promise<ActionResult>
  rowExtra?: (item: T) => ReactNode
}

const BUTTON =
  'inline-flex h-9 items-center justify-center rounded-xs border border-border px-3 text-sm font-medium text-foreground disabled:pointer-events-none disabled:opacity-50'
const PRIMARY =
  'inline-flex h-10 items-center justify-center rounded-xs bg-foreground px-4 text-sm font-medium text-background disabled:pointer-events-none disabled:opacity-50'

const emptyValues = (fields: FieldSpec[]): Values => Object.fromEntries(fields.map((f) => [f.name, '']))

function FieldInput({ spec, id, value, onChange }: { spec: FieldSpec; id: string; value: string; onChange: (value: string) => void }) {
  if (spec.type === 'select') {
    return (
      <div className="grid gap-2">
        <label htmlFor={id} className="text-sm font-medium text-foreground">
          {spec.label}
        </label>
        <select
          id={id}
          name={spec.name}
          value={value}
          required={spec.required}
          onChange={(event) => onChange(event.target.value)}
          className="h-10 w-full rounded-xs border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">{spec.emptyLabel ?? 'Choisir…'}</option>
          {spec.options?.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    )
  }
  if (spec.type === 'checkbox') {
    return (
      <label htmlFor={id} className="flex items-center gap-2 text-sm font-medium text-foreground">
        <input id={id} name={spec.name} type="checkbox" checked={value === 'true'} onChange={(event) => onChange(event.target.checked ? 'true' : '')} />
        {spec.label}
      </label>
    )
  }
  return (
    <Field
      id={id}
      label={spec.label}
      type={spec.type ?? 'text'}
      value={value}
      required={spec.required}
      maxLength={spec.maxLength}
      min={spec.min}
      step={spec.step}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}

export default function EntityManager<T extends { id: string }>({
  title,
  singular,
  emptyText,
  items,
  fields,
  describe,
  toValues,
  onCreate,
  onUpdate,
  onDelete,
  rowExtra,
}: Props<T>) {
  const router = useRouter()
  const uid = useId()
  const [values, setValues] = useState<Values>(() => emptyValues(fields))
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editValues, setEditValues] = useState<Values>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  async function run(key: string, call: () => Promise<ActionResult>, onDone: () => void) {
    setBusy(key)
    setError(null)
    try {
      const result = await call()
      if ('error' in result) {
        setError(result.error ?? 'Une erreur est survenue.')
        return
      }
      onDone()
      startTransition(() => router.refresh())
    } catch {
      setError('Connexion impossible. Réessayez.')
    } finally {
      setBusy(null)
    }
  }

  const editableFields = fields.filter((f) => !f.createOnly)

  return (
    <section className="mt-10">
      <h2 className="text-lg font-medium text-foreground">{title}</h2>
      <div className="mt-2">
        <FormError message={error} />
      </div>

      <form
        className="mt-4 grid gap-5 rounded-sm border border-border p-5 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault()
          void run('create', () => onCreate(values), () => setValues(emptyValues(fields)))
        }}
      >
        <p className="text-sm font-medium text-foreground sm:col-span-2">Ajouter {singular}</p>
        {fields.map((spec) => (
          <FieldInput
            key={spec.name}
            spec={spec}
            id={`${uid}-new-${spec.name}`}
            value={values[spec.name] ?? ''}
            onChange={(value) => setValues((current) => ({ ...current, [spec.name]: value }))}
          />
        ))}
        <div className="sm:col-span-2">
          <button type="submit" className={PRIMARY} disabled={busy !== null}>
            {busy === 'create' ? 'Enregistrement…' : 'Ajouter'}
          </button>
        </div>
      </form>

      {items.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        <ul className="mt-4 grid gap-3">
          {items.map((item) => {
            const { title: itemTitle, subtitle } = describe(item)
            if (editingId === item.id) {
              return (
                <li key={item.id} className="rounded-sm border border-border p-4">
                  <form
                    className="grid gap-4 sm:grid-cols-2"
                    onSubmit={(event) => {
                      event.preventDefault()
                      void run(item.id, () => onUpdate(item.id, editValues), () => setEditingId(null))
                    }}
                  >
                    {editableFields.map((spec) => (
                      <FieldInput
                        key={spec.name}
                        spec={spec}
                        id={`${uid}-${item.id}-${spec.name}`}
                        value={editValues[spec.name] ?? ''}
                        onChange={(value) => setEditValues((current) => ({ ...current, [spec.name]: value }))}
                      />
                    ))}
                    <div className="flex gap-2 sm:col-span-2">
                      <button type="submit" className={PRIMARY} disabled={busy !== null}>
                        {busy === item.id ? 'Enregistrement…' : 'Enregistrer'}
                      </button>
                      <button type="button" className={BUTTON} onClick={() => setEditingId(null)}>
                        Annuler
                      </button>
                    </div>
                  </form>
                </li>
              )
            }
            return (
              <li key={item.id} className="flex flex-col gap-3 rounded-sm border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-medium text-foreground">{itemTitle}</h3>
                  {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {rowExtra?.(item)}
                  <button
                    type="button"
                    className={BUTTON}
                    disabled={busy !== null}
                    onClick={() => {
                      setError(null)
                      setEditValues(toValues(item))
                      setEditingId(item.id)
                    }}
                  >
                    Modifier
                  </button>
                  <button
                    type="button"
                    className={BUTTON}
                    disabled={busy !== null}
                    onClick={() => {
                      if (!window.confirm(`Supprimer « ${itemTitle} » ?`)) return
                      void run(item.id, () => onDelete(item.id), () => {})
                    }}
                  >
                    {busy === item.id ? 'Suppression…' : 'Supprimer'}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
