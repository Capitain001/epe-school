import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { Suspense, type ReactNode } from 'react'
import AppSidebar, { SidebarSkeleton } from '@/components/app/AppSidebar'
import { POST_AUTH_PATH, buildLoginUrl } from '@/client/auth/postAuthRedirect'
import { auth } from '@/lib/auth'
import { authAccess } from '@/services/auth'
import { getSchoolName } from '@/services/school/server'

// La session est résolue côté serveur ; le schoolId vient de authAccess, jamais du client.
async function Sidebar() {
  const access = await authAccess()
  if (!access.data) redirect(buildLoginUrl(POST_AUTH_PATH))

  const [session, schoolName] = await Promise.all([
    auth.api.getSession({ headers: await headers() }),
    getSchoolName(access.data.schoolId),
  ])
  if (!session) redirect(buildLoginUrl(POST_AUTH_PATH))

  const canManage = access.data.roles.some((role) => role === 'ADMIN' || role === 'DIRECTOR')
  const email = session.user.email
  const name = session.user.name?.trim() || email

  return <AppSidebar schoolName={schoolName ?? 'École'} user={{ name, email }} canManage={canManage} />
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col md:flex-row">
      <Suspense fallback={<SidebarSkeleton />}>
        <Sidebar />
      </Suspense>
      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8 md:py-10">{children}</div>
      </main>
    </div>
  )
}
