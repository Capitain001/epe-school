import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { Suspense } from 'react'
import { buildLoginUrl } from '@/client/auth/postAuthRedirect'
import MemberFunctionAssignment from '@/app/members/MemberFunctionAssignment'
import { authAccess } from '@/services/auth'
import { getActiveSchoolPersonnel } from '@/services/user-school/database/user-school.queries'
import { parsePersonnelAssignableFunctionNames } from '@/services/user-function/policy'

async function MembersContent() {
  const access = await authAccess({ roles: ['ADMIN', 'DIRECTOR'] })
  if (!access.data) {
    if (access.status === 401) redirect(buildLoginUrl('/members'))
    notFound()
  }

  const members = await getActiveSchoolPersonnel(access.data.schoolId)

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10">
      <Link href="/dashboard" className="text-sm underline underline-offset-4">
        Retour au tableau de bord
      </Link>
      <h1 className="mt-6 text-2xl font-semibold tracking-tight text-foreground">Membres du personnel</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Attribuez les fonctions qui définissent les accès métier du personnel.
      </p>
      {members.length === 0 ? (
        <p className="mt-8 text-sm text-muted-foreground">Aucun membre PERSONNEL actif.</p>
      ) : (
        <ul className="mt-8 divide-y divide-border border-y border-border">
          {members.map((member) => (
            <li key={member.id} className="grid gap-4 py-5 sm:grid-cols-2">
              <div>
                <h2 className="font-medium text-foreground">
                  {[member.firstName, member.lastName].filter(Boolean).join(' ') || member.email}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">{member.email}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Rôles : {member.roles.join(', ')}
                </p>
              </div>
              <MemberFunctionAssignment
                userId={member.id}
                functionNames={parsePersonnelAssignableFunctionNames(member.functionNames) ?? []}
              />
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}

export default function MembersPage() {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-3xl px-6 py-10"><p role="status">Chargement…</p></main>}>
      <MembersContent />
    </Suspense>
  )
}
