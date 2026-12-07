import { notFound, redirect } from 'next/navigation'
import { Suspense } from 'react'
import Link from 'next/link'
import { UserPlus } from 'lucide-react'
import { buildLoginUrl } from '@/client/auth/postAuthRedirect'
import { BUTTON_PRIMARY, EmptyState, PageHeader } from '@/components/app/ui'
import { StructureLoading } from '@/components/structure/StructureShell'
import { authAccess } from '@/services/auth'
import { getActiveSchoolPersonnel } from '@/services/user-school/database/user-school.queries'
import { parsePersonnelAssignableFunctionNames } from '@/services/user-function/policy'
import MemberFunctionAssignment from './MemberFunctionAssignment'

function getMemberDisplayName(member: {
  firstName: string | null
  lastName: string | null
  email: string
}) {
  const email = member.email.trim().toLowerCase()

  return [member.firstName, member.lastName]
    .map((name) => name?.trim() ?? '')
    .filter((name) => name && name.toLowerCase() !== email)
    .join(' ')
}

async function MembersContent() {
  const access = await authAccess({ roles: ['ADMIN', 'DIRECTOR'] })
  if (!access.data) {
    if (access.status === 401) redirect(buildLoginUrl('/members'))
    notFound()
  }

  const members = await getActiveSchoolPersonnel(access.data.schoolId)

  return (
    <>
      <PageHeader
        title="Membres"
        description="Personnel de l’établissement et fonctions attribuées."
        actions={
          <Link href="/members/invite" className={BUTTON_PRIMARY}>
            <UserPlus aria-hidden className="size-4" />
            Inviter
          </Link>
        }
      />
      {members.length === 0 ? (
        <div className="mt-6">
          <EmptyState>Aucun membre du personnel actif.</EmptyState>
        </div>
      ) : (
        <ul className="mt-2 divide-y divide-border border-b border-border">
          {members.map((member) => {
            const displayName = getMemberDisplayName(member)

            return (
              <li key={member.id} className="grid gap-4 py-5 sm:grid-cols-2">
                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground">{displayName || member.email}</p>
                  {displayName && (
                    <p className="mt-0.5 truncate text-sm text-muted-foreground">{member.email}</p>
                  )}
                  <p className="mt-0.5 text-xs text-muted-foreground">{member.roles.join(', ')}</p>
                </div>
                <MemberFunctionAssignment
                  userId={member.id}
                  functionNames={parsePersonnelAssignableFunctionNames(member.functionNames) ?? []}
                />
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

export default function MembersPage() {
  return (
    <Suspense fallback={<StructureLoading />}>
      <MembersContent />
    </Suspense>
  )
}
