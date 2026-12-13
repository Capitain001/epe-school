//src\app\register\page.tsx
'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { registerRequest, setActiveSchoolRequest, type SchoolInput } from '@/client/auth/authRequests'
import { buildLoginUrl, POST_AUTH_PATH } from '@/client/auth/postAuthRedirect'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { Field, FormError } from '@/components/auth/Field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { authClient } from '@/lib/auth-client'

const SCHOOL_TYPE_CHOICES: { value: 'PRIVE' | 'PUBLIC'; label: string }[] = [
  { value: 'PRIVE', label: 'Privé' },
  { value: 'PUBLIC', label: 'Public' },
]

const inputClass =
  'h-10 w-full rounded-xs border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring'
const buttonClass =
  'inline-flex min-h-10 items-center justify-center rounded-xs bg-foreground px-4 text-sm font-medium text-background disabled:pointer-events-none disabled:opacity-50'
const secondaryButtonClass =
  'inline-flex min-h-10 items-center justify-center rounded-xs border border-border px-4 text-sm font-medium text-foreground disabled:pointer-events-none disabled:opacity-50'

type AccountFields = {
  firstName: string
  lastName: string
  email: string
  password: string
}

export default function RegisterPage() {
  const router = useRouter()
  const [step, setStep] = useState<'type' | 'schoolName' | 'account' | 'password'>('type')
  const [type, setType] = useState<SchoolInput['type']>('PRIVE')
  const [schoolName, setSchoolName] = useState('')
  const [account, setAccount] = useState<AccountFields>({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
  })
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [pendingStage, setPendingStage] = useState<'creation' | 'connexion' | 'activation'>('creation')
  const [isSchoolCreated, setIsSchoolCreated] = useState(false)

  function updateAccount(field: keyof AccountFields, value: string) {
    setAccount((current) => ({ ...current, [field]: value }))
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSchoolCreated) return

    if (step === 'type') {
      setError(null)
      setStep('schoolName')
      return
    }

    if (step === 'schoolName') {
      setError(null)
      setStep('account')
      return
    }

    if (step === 'account') {
      setError(null)
      setStep('password')
      return
    }

    setPending(true)
    setPendingStage('creation')
    setError(null)

    const created = await registerRequest(
      {
        email: account.email.trim().toLowerCase(),
        password: account.password,
        firstName: account.firstName.trim(),
        lastName: account.lastName.trim(),
      },
      {
        name: schoolName.trim(),
        type,
        country: 'TG',
      },
    )
    if ('error' in created) return fail(created.error)

    setIsSchoolCreated(true)
    setPendingStage('connexion')
    let signedIn
    try {
      signedIn = await authClient.signIn.email({
        email: account.email.trim().toLowerCase(),
        password: account.password,
      })
    } catch (cause) {
      console.error('Automatic sign-in failed after registration', cause)
      return fail('École créée. Connectez-vous pour terminer la configuration.')
    }
    if (signedIn.error) return fail('École créée. Connectez-vous pour terminer la configuration.')

    setPendingStage('activation')
    let active
    try {
      active = await setActiveSchoolRequest(created.data.schoolId)
    } catch (cause) {
      console.error('School activation failed after registration', cause)
      return fail('École créée. Connectez-vous pour terminer la configuration.')
    }
    if ('error' in active) {
      return fail('École créée. Connectez-vous pour terminer la configuration.')
    }

    setStep('type')
    setType('PRIVE')
    setSchoolName('')
    setAccount({ firstName: '', lastName: '', email: '', password: '' })
    setPending(false)
    setPendingStage('creation')
    router.replace(POST_AUTH_PATH)
  }

  function fail(message: string) {
    setError(message)
    setPending(false)
  }

  const currentStep =
    step === 'type' ? 1 : step === 'schoolName' ? 2 : step === 'account' ? 3 : 4

  return (
    <AuthLayout
      title={
        step === 'type'
          ? 'Quel type d’établissement ?'
          : step === 'schoolName'
            ? 'Nom de l’établissement ?'
            : step === 'account'
              ? schoolName.trim()
                ? `Qui gère l’établissement ${schoolName.trim()} ?`
                : 'Qui gère l’établissement ?'
              : 'Choisissez un mot de passe'
      }
      footer={
        <>
          Déjà un compte ?{' '}
          <Link href="/login" className="text-foreground underline underline-offset-4">
            Se connecter
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="grid gap-5">
        <p
          className="fixed right-6 top-6 text-xs font-medium text-muted-foreground"
          aria-label={`Étape ${currentStep} sur 4`}
          aria-live="polite"
        >
          {currentStep}/4
        </p>

        {isSchoolCreated && error ? (
          <>
            <FormError message={error} />
            <Link href={buildLoginUrl(POST_AUTH_PATH)} className={buttonClass}>
              Se connecter
            </Link>
          </>
        ) : step === 'type' ? (
          <>
            <fieldset className="grid gap-3">
              <legend className="mb-1 text-sm font-medium text-foreground">
                Sélectionnez une option
              </legend>
              {SCHOOL_TYPE_CHOICES.map((option) => (
                <label
                  key={option.value}
                  className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xs border px-3 text-sm ${
                    type === option.value
                      ? 'border-brand bg-brand-soft'
                      : 'border-border'
                  }`}
                >
                  <input
                    type="radio"
                    name="schoolType"
                    value={option.value}
                    checked={type === option.value}
                    onChange={() => {
                      setType(option.value)
                      setError(null)
                    }}
                    className="size-4 accent-brand"
                  />
                  <span>{option.label}</span>
                </label>
              ))}
              <Select
                items={{ CONFESSIONNEL: 'Confessionnel' }}
                value={type === 'CONFESSIONNEL' ? type : null}
                onValueChange={(value) => {
                  if (value === 'CONFESSIONNEL') {
                    setType(value)
                    setError(null)
                  }
                }}
              >
                <SelectTrigger
                  showIcon={false}
                  aria-label="Autre"
                  className="h-11 w-full rounded-xs border-dashed border-border bg-background px-3 text-foreground data-[size=default]:h-11"
                >
                  <SelectValue placeholder="Autre" />
                </SelectTrigger>
                <SelectContent
                  align="start"
                  className="rounded-xs border border-border bg-background text-foreground shadow-none ring-0"
                >
                  <SelectItem value="CONFESSIONNEL" className="rounded-xs">
                    Confessionnel
                  </SelectItem>
                </SelectContent>
              </Select>
            </fieldset>

            <FormError message={error} />

            <button type="submit" className={buttonClass}>
              Continuer
            </button>
          </>
        ) : step === 'schoolName' ? (
          <>
            <Field
              id="schoolName"
              label="Nom de l’établissement"
              value={schoolName}
              onChange={(event) => setSchoolName(event.target.value)}
              className={inputClass}
              autoComplete="organization"
              minLength={2}
              required
            />
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                className={secondaryButtonClass}
                onClick={() => setStep('type')}
              >
                Retour
              </button>
              <button type="submit" className={buttonClass}>
                Continuer
              </button>
            </div>
          </>
        ) : step === 'account' ? (
          <>
            <Field
              id="firstName"
              label="Prénom"
              value={account.firstName}
              onChange={(event) => updateAccount('firstName', event.target.value)}
              className={inputClass}
              autoComplete="given-name"
              required
            />
            <Field
              id="lastName"
              label="Nom"
              value={account.lastName}
              onChange={(event) => updateAccount('lastName', event.target.value)}
              className={inputClass}
              autoComplete="family-name"
              required
            />
            <Field
              id="email"
              label="Email"
              type="email"
              value={account.email}
              onChange={(event) => updateAccount('email', event.target.value)}
              className={inputClass}
              autoComplete="email"
              required
            />

            <FormError message={error} />

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                className={secondaryButtonClass}
                onClick={() => setStep('schoolName')}
              >
                Retour
              </button>
              <button type="submit" className={buttonClass}>
                Continuer
              </button>
            </div>
          </>
        ) : (
          <>
            <Field
              id="password"
              label="Mot de passe"
              type="password"
              value={account.password}
              onChange={(event) => updateAccount('password', event.target.value)}
              className={inputClass}
              autoComplete="new-password"
              minLength={8}
              required
            />

            <FormError message={error} />

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                className={secondaryButtonClass}
                onClick={() => setStep('account')}
                disabled={pending}
              >
                Retour
              </button>
              <button type="submit" className={buttonClass} disabled={pending}>
                {pending
                  ? pendingStage === 'creation'
                    ? 'Création…'
                    : pendingStage === 'connexion'
                      ? 'Connexion…'
                      : 'Activation…'
                  : 'Créer mon compte'}
              </button>
            </div>
          </>
        )}
      </form>
    </AuthLayout>
  )
}
