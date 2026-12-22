import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import HubEnrollmentsClient from '@/components/hubs/HubEnrollmentsClient'
import { StructureLoading } from '@/components/structure/StructureShell'
import { listSchoolHubEnrollments } from '@/modules/sync/hubEnrollment'
import { authAccess } from '@/services/auth'

async function HubsContent() {
  const access = await authAccess({ roles: ['ADMIN'] })
  if (!access.data) redirect('/dashboard')

  const enrollments = await listSchoolHubEnrollments(access.data.schoolId)
  const initialRows = enrollments.map((row) => ({
    id: row.id,
    hubId: row.hubId,
    shortCode: row.shortCode,
    status: row.status,
    enrolledAt: row.enrolledAt.toISOString(),
    lastSeenAt: row.lastSeenAt ? row.lastSeenAt.toISOString() : null,
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
  }))

  return <HubEnrollmentsClient initialRows={initialRows} />
}

export default function HubsPage() {
  return (
    <Suspense fallback={<div className="mt-6"><StructureLoading /></div>}>
      <HubsContent />
    </Suspense>
  )
}
