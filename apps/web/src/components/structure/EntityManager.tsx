'use client'

// Liste + formulaire d'ajout + modification en ligne + suppression, pour une entité de structure.
// Les pages passent les actions serveur ; les conversions formulaire → entrée vivent dans le wrapper client.
import { Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useId, useMemo, useState, useTransition, type ReactNode } from 'react'
import { BUTTON_OUTLINE, BUTTON_PRIMARY, EmptyState, IconButton, INPUT, Table, Td, Th } from '@/components/app/ui'
import ReusableDialog from '@/components/app/ReusableDialog'
import { Field, FormError } from '@/components/auth/Field'
import type { Values } from './values'

export type FieldSpec = {
  name: string
  label: string
  type?: 'text' | 'number' | 'date' | 'select' | 'checkbox' | 'checkboxes'
  required?: boolean
  maxLength?: number
  min?: number
  step?: number
  options?: { value: string; label: string; disabled?: boolean }[] // select ou cases à cocher
  emptyLabel?: string // select facultatif : libellé de « aucune valeur »
  createOnly?: boolean // non modifiable après création
  editOnly?: boolean // uniquement disponible pendant la modification
  collapsible?: boolean // regroupe les options dans un bloc repliable
  fullWidth?: boolean
  defaultValue?: string
  onValueChange?: (value: string, values: Values) => Values
  secondary?: boolean
  hideLabel?: boolean
}

type ActionResult = { error?: string } | { data: unknown }

export type Column<T> = { header: string; cell: (item: T) => ReactNode; className?: string }

type Mode = { kind: 'create' } | { kind: 'edit'; id: string } | null

type Props<T extends { id: string }> = {
  title: string
  heading?: boolean // affiche `title` comme titre de section (pages à plusieurs listes)
  searchable?: boolean // champ de recherche client (true par défaut)
  columns?: Column<T>[] // à défaut : titre + détail issus de `describe`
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

const FORM_BUTTON = 'h-10 px-4'

const emptyValues = (fields: FieldSpec[]): Values => Object.fromEntries(fields.map((f) => [f.name, f.defaultValue ?? '']))

function FieldInput({ spec, id, value, onChange }: { spec: FieldSpec; id: string; value: string; onChange: (value: string) => void }) {
  if (spec.type === 'checkboxes') {
    const selected = value ? value.split(',') : []
    const options = (
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {spec.options?.map((option) => {
          const checked = selected.includes(option.value)
          return (
            <label
              key={option.value}
              className={`inline-flex min-h-9 items-center gap-2 rounded-xs px-1 text-sm ${
                option.disabled
                  ? 'cursor-not-allowed text-muted-foreground opacity-50'
                  : 'text-foreground hover:bg-muted'
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={option.disabled}
                onChange={() => {
                  const next = checked
                    ? selected.filter((item) => item !== option.value)
                    : [...selected, option.value]
                  onChange(next.join(','))
                }}
                className="size-4 accent-foreground"
              />
              {option.label}
            </label>
          )
        })}
      </div>
    )
    if (spec.collapsible) {
      return (
        <details>
          <summary className="cursor-pointer text-sm font-medium text-foreground">
            {spec.label}{selected.length > 0 ? ` (${selected.length} sélectionnée${selected.length > 1 ? 's' : ''})` : ''}
          </summary>
          <fieldset className="mt-3">
            <legend className="sr-only">{spec.label}</legend>
            {options}
          </fieldset>
        </details>
      )
    }
    return (
      <fieldset className="grid gap-2 sm:col-span-2">
        <legend className="mb-1 text-sm font-medium text-foreground">{spec.label}</legend>
        {options}
      </fieldset>
    )
  }
  if (spec.type === 'select') {
    return (
      <div className="grid gap-2">
        {!spec.hideLabel && (
          <label htmlFor={id} className="text-sm font-medium text-foreground">
            {spec.label}
          </label>
        )}
        <select
          id={id}
          name={spec.name}
          aria-label={spec.hideLabel ? spec.label : undefined}
          value={value}
          required={spec.required}
          onChange={(event) => onChange(event.target.value)}
          className={`${INPUT} h-10`}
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
  heading = false,
  searchable = true,
  columns,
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
  const [mode, setMode] = useState<Mode>(null)
  const [values, setValues] = useState<Values>(() => emptyValues(fields))
  const [query, setQuery] = useState('')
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

  const cols: Column<T>[] = columns ?? [
    { header: 'Nom', cell: (item) => describe(item).title },
    { header: 'Détail', cell: (item) => describe(item).subtitle ?? '', className: 'text-muted-foreground' },
  ]

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return items
    return items.filter((item) => {
      const { title: t, subtitle } = describe(item)
      return `${t} ${subtitle ?? ''}`.toLowerCase().includes(needle)
    })
    // `describe` est recréé à chaque rendu parent : seule la liste et la saisie comptent ici.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, query])

  const formFields =
    mode?.kind === 'edit'
      ? fields.filter((field) => !field.createOnly)
      : fields.filter((field) => !field.editOnly)
  const secondaryFields = formFields.filter((field) => field.secondary)
  const primaryFields = formFields.filter((field) => !field.secondary)

  function renderField(spec: FieldSpec) {
    const valueId = `${uid}-${spec.name}`
    return (
      <div key={spec.name} className={spec.fullWidth ? 'sm:col-span-2' : undefined}>
        <FieldInput
          spec={spec}
          id={valueId}
          value={values[spec.name] ?? ''}
          onChange={(value) =>
            setValues((current) => {
              const next = { ...current, [spec.name]: value }
              return spec.onValueChange ? spec.onValueChange(value, next) : next
            })
          }
        />
      </div>
    )
  }

  function openCreate() {
    setError(null)
    setValues(emptyValues(fields))
    setMode({ kind: 'create' })
  }

  function openEdit(item: T) {
    setError(null)
    setValues(toValues(item))
    setMode({ kind: 'edit', id: item.id })
  }

  return (
    <section className={heading ? 'mt-10 first:mt-8' : 'mt-6'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {heading ? <h2 className="text-sm font-semibold text-foreground">{title}</h2> : <span />}
        <div className="flex items-center gap-2">
          {searchable && items.length > 0 && (
            <div className="relative">
              <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Rechercher"
                aria-label={`Rechercher parmi : ${title}`}
                className={`${INPUT} w-44 pl-8 sm:w-52`}
              />
            </div>
          )}
          <button type="button" className={BUTTON_PRIMARY} onClick={openCreate} disabled={mode?.kind === 'create'}>
            <Plus aria-hidden className="size-4" />
            Ajouter
          </button>
        </div>
      </div>

      {error && !mode && (
        <div className="mt-4">
          <FormError message={error} />
        </div>
      )}

      <ReusableDialog
        open={mode !== null}
        title={mode?.kind === 'create' ? `Ajouter ${singular}` : 'Modifier'}
        onClose={() => setMode(null)}
        closeDisabled={busy !== null}
        hideHeader
      >
        <form
          className="grid gap-5 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (!mode) return

            if (mode.kind === 'create') {
              void run('save', () => onCreate(values), () => setMode(null))
            } else {
              void run('save', () => onUpdate(mode.id, values), () => setMode(null))
            }
          }}
        >
          {secondaryFields.length > 0 && (
            <div className="sm:col-span-2 flex justify-end">
              <div className="w-full max-w-64">
                <div className="grid gap-5">{secondaryFields.map(renderField)}</div>
              </div>
            </div>
          )}
          {primaryFields.map(renderField)}
          <div className="sm:col-span-2">
            <FormError message={error} />
          </div>
          <div className="mt-8 flex justify-end gap-2 sm:col-span-2">
            <button
              type="button"
              className={`${BUTTON_OUTLINE} ${FORM_BUTTON}`}
              onClick={() => setMode(null)}
              disabled={busy !== null}
            >
              Annuler
            </button>
            <button type="submit" className={`${BUTTON_PRIMARY} ${FORM_BUTTON}`} disabled={busy !== null}>
              {busy === 'save' ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </ReusableDialog>

      <div className="mt-5">
        {items.length === 0 ? (
          <EmptyState>{emptyText}</EmptyState>
        ) : visible.length === 0 ? (
          <EmptyState>Aucun résultat.</EmptyState>
        ) : (
          <Table>
            <thead>
              <tr>
                {cols.map((col) => (
                  <Th key={col.header}>{col.header}</Th>
                ))}
                <Th className="w-0 pr-0">
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {visible.map((item) => {
                const itemTitle = describe(item).title
                const rowBusy = busy === item.id
                return (
                  <tr key={item.id} className={mode?.kind === 'edit' && mode.id === item.id ? 'bg-muted/50' : undefined}>
                    {cols.map((col, index) => (
                      <Td key={col.header} className={`${index === 0 ? 'font-medium' : ''} ${col.className ?? ''}`}>
                        {col.cell(item)}
                      </Td>
                    ))}
                    <Td className="pr-0">
                      <div className="flex items-center justify-end gap-1">
                        {rowExtra?.(item)}
                        <IconButton label={`Modifier ${itemTitle}`} disabled={busy !== null} onClick={() => openEdit(item)}>
                          <Pencil aria-hidden className="size-4" />
                        </IconButton>
                        <IconButton
                          label={`Supprimer ${itemTitle}`}
                          danger
                          disabled={busy !== null}
                          aria-busy={rowBusy}
                          onClick={() => {
                            if (!window.confirm(`Supprimer « ${itemTitle} » ?`)) return
                            void run(item.id, () => onDelete(item.id), () => {})
                          }}
                        >
                          <Trash2 aria-hidden className="size-4" />
                        </IconButton>
                      </div>
                    </Td>
                  </tr>
                )
              })}
            </tbody>
          </Table>
        )}
      </div>
    </section>
  )
}
