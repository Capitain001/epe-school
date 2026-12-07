import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { Suspense } from 'react'
import { POST_AUTH_PATH, buildLoginUrl } from '@/client/auth/postAuthRedirect'
import { authAccess } from '@/services/auth'
import { getSchoolName } from '@/services/school/server'

async function DashboardContent() {
  const access = await authAccess()
  if (!access.data) redirect(buildLoginUrl(POST_AUTH_PATH))

  const schoolName = await getSchoolName(access.data.schoolId)
  if (!schoolName) notFound()

  const canInviteMembers = access.data.roles.some(
    (role) => role === 'ADMIN' || role === 'DIRECTOR',
  )

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{schoolName}</h1>
      {canInviteMembers && (
        <div className="mt-4 flex gap-4">
          <Link href="/members/invite" className="inline-block text-sm underline underline-offset-4">
            Inviter votre équipe
          </Link>
          <Link href="/members" className="inline-block text-sm underline underline-offset-4">
            Gérer les membres
          </Link>
          <Link href="/academic-years" className="inline-block text-sm underline underline-offset-4">
            Années scolaires
          </Link>
          <Link href="/structure" className="inline-block text-sm underline underline-offset-4">
            Structure de l’école
          </Link>
          <Link href="/students" className="inline-block text-sm underline underline-offset-4">
            Élèves
          </Link>
        </div>
      )}
    </>
  )
}

export default function DashboardPage() {
  return (
    <main className="mx-auto min-h-svh w-full max-w-3xl px-6 py-10">
      <Suspense fallback={<p role="status">Chargement…</p>}>
        <DashboardContent />
      </Suspense>
    </main>
  )
}
