//src\app\page.tsx
import Link from 'next/link'
import OfflineIndicator from '@/components/network/OfflineIndicator'

const FEATURES = [
  {
    number: '01',
    title: 'Une vision claire',
    description:
      'Retrouvez les informations importantes de votre établissement dans un espace simple à parcourir.',
  },
  {
    number: '02',
    title: 'Du primaire au lycée',
    description:
      'Une plateforme pensée pour les réalités de chaque niveau et les parcours de vos élèves.',
  },
  {
    number: '03',
    title: 'Pour les équipes',
    description:
      'Des outils essentiels pour organiser le quotidien et faire avancer la communauté éducative.',
  },
]

const LEVELS = [
  {
    number: '01',
    title: 'Primaire',
    description: 'Le suivi des élèves et de la classe.',
  },
  {
    number: '02',
    title: 'Collège',
    description: 'Les classes, les matières et les équipes.',
  },
  {
    number: '03',
    title: 'Lycée',
    description: 'Un cadre adapté aux parcours et aux séries.',
  },
]

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-4">
      <path
        d="M4.167 10h11.666m0 0-5-5m5 5-5 5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default function Home() {
  return (
    <main className="min-h-svh bg-background text-foreground">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-5 sm:px-8">
        <Link href="/" aria-label="EPE School, accueil" className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-xs border border-brand text-base font-semibold text-brand">
            E
          </span>
          <span className="text-base font-semibold tracking-tight">EPE School</span>
        </Link>

        <nav
          aria-label="Navigation principale"
          className="hidden items-center gap-7 text-sm text-muted-foreground md:flex"
        >
          <a href="#fonctionnalites" className="hover:text-foreground">La plateforme</a>
          <a href="#niveaux" className="hover:text-foreground">Les niveaux</a>
          <Link href="/login" className="hover:text-foreground">Connexion</Link>
        </nav>

        <div className="flex items-center gap-4">
          <OfflineIndicator />
          <Link
            href="/register"
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xs bg-foreground px-4 text-sm font-medium text-background hover:opacity-85"
          >
            Créer mon école
            <ArrowIcon />
          </Link>
        </div>
      </header>

      <section className="mx-auto grid w-full max-w-6xl gap-12 px-6 pb-16 pt-12 sm:px-8 sm:pb-20 sm:pt-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-20 lg:py-24">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold tracking-wide text-brand">
            LA GESTION SCOLAIRE, PLUS SIMPLE
          </p>
          <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Une école mieux organisée.
            <span className="block text-brand">Chaque jour.</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
            EPE School accompagne les établissements du primaire au lycée pour
            organiser la vie scolaire et donner aux équipes une vision claire
            de leur quotidien.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/register"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xs bg-brand px-5 text-sm font-semibold text-brand-foreground hover:opacity-90"
            >
              Découvrir EPE School
              <ArrowIcon />
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center justify-center rounded-xs border border-border px-5 text-sm font-semibold hover:bg-brand-soft"
            >
              J’ai déjà un compte
            </Link>
          </div>
        </div>

        <div id="niveaux" className="self-center">
          <h2 className="text-sm font-semibold text-muted-foreground">
            POUR CHAQUE NIVEAU
          </h2>
          <ul className="mt-3 border-y border-border">
            {LEVELS.map((level) => (
              <li
                key={level.number}
                className="flex items-start gap-4 border-b border-border py-5 last:border-b-0"
              >
                <span className="pt-1 text-xs font-medium text-brand">{level.number}</span>
                <div>
                  <h3 className="font-semibold">{level.title}</h3>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    {level.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="fonctionnalites" className="border-y border-border">
        <div className="mx-auto w-full max-w-6xl px-6 py-14 sm:px-8 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-brand">PENSÉ POUR VOS ÉQUIPES</p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
              Le quotidien scolaire, sans complexité.
            </h2>
            <p className="mt-3 text-base leading-7 text-muted-foreground">
              Une base claire pour rassembler les outils dont votre établissement a besoin.
            </p>
          </div>
          <div className="mt-8 grid gap-7 md:grid-cols-3 md:gap-8">
            {FEATURES.map((feature) => (
              <article key={feature.number} className="border-t border-border pt-4">
                <p className="text-sm font-semibold text-brand">{feature.number}</p>
                <h3 className="mt-3 font-semibold">{feature.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {feature.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-5 px-6 py-12 sm:flex-row sm:items-center sm:px-8 sm:py-14">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            Prêt à organiser votre établissement ?
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Créez votre espace école et invitez votre équipe.
          </p>
        </div>
        <Link
          href="/register"
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xs bg-foreground px-4 text-sm font-medium text-background hover:opacity-85"
        >
          Commencer
          <ArrowIcon />
        </Link>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-6 py-5 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>© EPE School</p>
          <p>La vie scolaire, mieux organisée.</p>
        </div>
      </footer>
    </main>
  )
}
