// src/app/register/page.tsx
'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'
import {
  createDesktopHandoffRequest,
  getPlansRequest,
  registerRequest,
  setActiveSchoolRequest,
  type PlanCode,
  type PlanSummary,
  type SchoolInput,
} from '@/client/auth/authRequests'
import { buildLoginUrl, POST_AUTH_PATH } from '@/client/auth/postAuthRedirect'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { Field, FormError } from '@/components/auth/Field'
import { authClient } from '@/lib/auth-client'
import { DesktopHandoffStep } from './DesktopHandoffStep'
import { FALLBACK_PLANS, PlanStep } from './PlanStep'

const SCHOOL_TYPE_CHOICES: { value: SchoolInput['type']; label: string }[] = [
  { value: 'PRIVE', label: 'Privé' },
  { value: 'PUBLIC', label: 'Public' },
  { value: 'CONFESSIONNEL', label: 'Confessionnel' },
]

const COUNTRY_CHOICES: { value: string; label: string }[] = [
  { value: 'TG', label: 'Togo' },
  { value: 'BJ', label: 'Bénin' },
  { value: 'CI', label: 'Côte d’Ivoire' },
  { value: 'SN', label: 'Sénégal' },
  { value: 'BF', label: 'Burkina Faso' },
  { value: 'ML', label: 'Mali' },
  { value: 'CM', label: 'Cameroun' },
  { value: 'GN', label: 'Guinée' },
  { value: 'FR', label: 'France' },
]

const inputClass =
  'h-10 w-full rounded-xs border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring'
const buttonClass =
  'inline-flex min-h-10 items-center justify-center rounded-xs bg-foreground px-4 text-sm font-medium text-background disabled:pointer-events-none disabled:opacity-50'
const secondaryButtonClass =
  'inline-flex min-h-10 items-center justify-center rounded-xs border border-border px-4 text-sm font-medium text-foreground disabled:pointer-events-none disabled:opacity-50'

type Step = 'plan' | 'school' | 'account' | 'password'
type AccountFields = { firstName: string; lastName: string; email: string; password: string }

const STEPS: Step[] = ['plan', 'school', 'account', 'password']

function StepIndicator({ current }: { current: number }) {
  return (
    <div className="mb-6 flex items-center gap-2">
      <div className="grid flex-1 grid-cols-4 gap-1.5" aria-hidden="true">
        {STEPS.map((key, index) => (
          <span
            key={key}
            className={`h-1 rounded-xs transition-colors ${
              index < current ? 'bg-foreground' : 'bg-border'
            }`}
          />
        ))}
      </div>
      <span className="text-xs text-muted-foreground">{current} / 4</span>
    </div>
  )
}

function RegisterFlow() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const isDesktop = searchParams.get('source') === 'desktop'

  const [plans, setPlans] = useState<PlanSummary[]>(FALLBACK_PLANS)
  const [planCode, setPlanCode] = useState<PlanCode>('STANDARD')
  const [step, setStep] = useState<Step>('plan')
  const [type, setType] = useState<SchoolInput['type']>('PRIVE')
  const [country, setCountry] = useState('TG')
  const [schoolName, setSchoolName] = useState('')
  const [account, setAccount] = useState<AccountFields>({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [pendingStage, setPendingStage] = useState<'creation' | 'connexion' | 'activation'>('creation')
  const [isSchoolCreated, setIsSchoolCreated] = useState(false)
  const [handoff, setHandoff] = useState<{ schoolName: string; email: string; deepLink: string | null } | null>(null)

  useEffect(() => {
    let cancelled = false
    getPlansRequest().then((res) => {
      if (cancelled || 'error' in res || res.data.plans.length === 0) return
      setPlans(res.data.plans)
    })
    return () => {
      cancelled = true
    }
  }, [])

  function updateAccount(field: keyof AccountFields, value: string) {
    setAccount((current) => ({ ...current, [field]: value }))
  }

  function fail(message: string) {
    setError(message)
    setPending(false)
  }

  function goBack() {
    setError(null)
    const idx = STEPS.indexOf(step)
    if (idx > 0) setStep(STEPS[idx - 1]!)
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSchoolCreated) return

    if (step === 'plan') {
      setError(null)
      setStep('school')
      return
    }

    if (step === 'school') {
      if (schoolName.trim().length < 2) return setError('Nom de l’établissement requis (2 caractères min.).')
      setError(null)
      setStep('account')
      return
    }

    if (step === 'account') {
      if (!account.firstName.trim() || !account.lastName.trim() || !account.email.trim()) {
        return setError('Tous les champs sont requis.')
      }
      setError(null)
      setStep('password')
      return
    }

    if (account.password.length < 8) {
      return setError('Le mot de passe doit contenir au moins 8 caractères.')
    }

    setPending(true)
    setPendingStage('creation')
    setError(null)

    const normalizedEmail = account.email.trim().toLowerCase()
    const trimmedSchoolName = schoolName.trim()

    const created = await registerRequest(
      {
        email: normalizedEmail,
        password: account.password,
        firstName: account.firstName.trim(),
        lastName: account.lastName.trim(),
      },
      {
        name: trimmedSchoolName,
        type,
        country,
        planCode,
      },
    )
    if ('error' in created) return fail(created.error)

    setIsSchoolCreated(true)
    setPendingStage('connexion')
    let signedIn
    try {
      signedIn = await authClient.signIn.email({
        email: normalizedEmail,
        password: account.password,
      })
    } catch (cause) {
      console.error('Automatic sign-in failed after registration', cause)
      if (isDesktop) {
        setPending(false)
        setHandoff({ schoolName: trimmedSchoolName, email: normalizedEmail, deepLink: null })
        return
      }
      return fail('École créée. Connectez-vous pour terminer la configuration.')
    }
    if (signedIn.error) {
      if (isDesktop) {
        setPending(false)
        setHandoff({ schoolName: trimmedSchoolName, email: normalizedEmail, deepLink: null })
        return
      }
      return fail('École créée. Connectez-vous pour terminer la configuration.')
    }

    setPendingStage('activation')
    let active
    try {
      active = await setActiveSchoolRequest(created.data.schoolId)
    } catch (cause) {
      console.error('School activation failed after registration', cause)
      if (isDesktop) {
        setPending(false)
        setHandoff({ schoolName: trimmedSchoolName, email: normalizedEmail, deepLink: null })
        return
      }
      return fail('École créée. Connectez-vous pour terminer la configuration.')
    }
    if ('error' in active) {
      if (isDesktop) {
        setPending(false)
        setHandoff({ schoolName: trimmedSchoolName, email: normalizedEmail, deepLink: null })
        return
      }
      return fail('École créée. Connectez-vous pour terminer la configuration.')
    }

    if (isDesktop) {
      const handoffRes = await createDesktopHandoffRequest()
      const deepLink =
        'data' in handoffRes
          ? `epe-school://auth?code=${encodeURIComponent(handoffRes.data.code)}`
          : null
      setPending(false)
      setHandoff({ schoolName: trimmedSchoolName, email: normalizedEmail, deepLink })
      return
    }

    setPending(false)
    router.replace(POST_AUTH_PATH)
  }

  if (handoff) {
    return (
      <AuthLayout
        title="Établissement créé"
        description={
          handoff.deepLink
            ? 'Redirection automatique vers l’application EPE school…'
            : 'Votre compte administrateur est prêt.'
        }
      >
        <DesktopHandoffStep
          schoolName={handoff.schoolName}
          email={handoff.email}
          deepLink={handoff.deepLink}
        />
      </AuthLayout>
    )
  }

  const currentStep = STEPS.indexOf(step) + 1
  const selectedPlanName = plans.find((p) => p.code === planCode)?.name ?? planCode

  const titles: Record<Step, { title: string; description: string }> = {
    plan: {
      title: 'Choisissez votre offre',
      description: 'Démarrez gratuitement pendant 30 jours, sans engagement.',
    },
    school: {
      title: 'Votre établissement',
      description: 'Ces informations apparaîtront sur vos documents officiels.',
    },
    account: {
      title: 'Compte administrateur',
      description: 'Le compte principal de direction de l’établissement.',
    },
    password: {
      title: 'Sécurisez votre accès',
      description: 'Choisissez un mot de passe d’au moins 8 caractères.',
    },
  }

  const pendingLabel =
    pendingStage === 'creation'
      ? 'Création de l’établissement…'
      : pendingStage === 'connexion'
        ? 'Connexion…'
        : 'Activation…'

  return (
    <AuthLayout
      wide={step === 'plan'}
      title={titles[step].title}
      description={titles[step].description}
      footer={
        isDesktop ? undefined : (
          <Link href={buildLoginUrl(POST_AUTH_PATH)} className="underline underline-offset-4 hover:text-foreground">
            Déjà un compte ? Se connecter
          </Link>
        )
      }
    >
      <StepIndicator current={currentStep} />

      <form onSubmit={onSubmit} className="space-y-5">
        {step === 'plan' ? (
          <PlanStep plans={plans} selected={planCode} onSelect={setPlanCode} />
        ) : null}

        {step === 'school' ? (
          <div className="space-y-4">
            <Field id="school-name" label="Nom de l’établissement">
              <input
                id="school-name"
                className={inputClass}
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="Ex. Collège Saint-Joseph"
                required
                autoFocus
              />
            </Field>

            <Field id="school-type" label="Type d’établissement">
              <div id="school-type" className="grid grid-cols-3 divide-x divide-border rounded-xs border border-border">
                {SCHOOL_TYPE_CHOICES.map((choice) => {
                  const active = choice.value === type
                  return (
                    <button
                      key={choice.value}
                      type="button"
                      onClick={() => setType(choice.value)}
                      className={`min-h-10 px-2 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-foreground text-background'
                          : 'bg-background text-foreground hover:bg-muted/40'
                      }`}
                    >
                      {choice.label}
                    </button>
                  )
                })}
              </div>
            </Field>

            <Field id="school-country" label="Pays">
              <select
                id="school-country"
                className={inputClass}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
              >
                {COUNTRY_CHOICES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        ) : null}

        {step === 'account' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field id="account-first-name" label="Prénom">
                <input
                  id="account-first-name"
                  className={inputClass}
                  value={account.firstName}
                  onChange={(e) => updateAccount('firstName', e.target.value)}
                  autoComplete="given-name"
                  required
                  autoFocus
                />
              </Field>
              <Field id="account-last-name" label="Nom">
                <input
                  id="account-last-name"
                  className={inputClass}
                  value={account.lastName}
                  onChange={(e) => updateAccount('lastName', e.target.value)}
                  autoComplete="family-name"
                  required
                />
              </Field>
            </div>

            <Field id="account-email" label="Email professionnel">
              <input
                id="account-email"
                className={inputClass}
                type="email"
                value={account.email}
                onChange={(e) => updateAccount('email', e.target.value)}
                autoComplete="email"
                required
              />
            </Field>
          </div>
        ) : null}

        {step === 'password' ? (
          <div className="space-y-4">
            <Field id="account-password" label="Mot de passe">
              <div className="relative">
                <input
                  id="account-password"
                  className={`${inputClass} pr-20`}
                  type={showPassword ? 'text' : 'password'}
                  value={account.password}
                  onChange={(e) => updateAccount('password', e.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 px-3 text-xs text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? 'Masquer' : 'Afficher'}
                </button>
              </div>
            </Field>

            <div className="flex items-center justify-between gap-2 rounded-xs border border-border bg-muted/30 px-3 py-2 text-xs">
              <span className="truncate text-muted-foreground">
                <span className="font-medium text-foreground">{schoolName.trim()}</span> · Offre {selectedPlanName}
              </span>
              <button
                type="button"
                onClick={() => setStep('plan')}
                className="shrink-0 underline underline-offset-4 text-muted-foreground hover:text-foreground"
              >
                Modifier
              </button>
            </div>
          </div>
        ) : null}

        <FormError message={error} />

        <div className="flex items-center justify-between gap-3 pt-1">
          {currentStep > 1 ? (
            <button type="button" onClick={goBack} disabled={pending} className={secondaryButtonClass}>
              Retour
            </button>
          ) : (
            <span />
          )}

          <button type="submit" disabled={pending} className={buttonClass}>
            {pending
              ? pendingLabel
              : step === 'password'
                ? 'Créer mon établissement'
                : 'Continuer'}
          </button>
        </div>
      </form>
    </AuthLayout>
  )
}

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterFlow />
    </Suspense>
  )
}
