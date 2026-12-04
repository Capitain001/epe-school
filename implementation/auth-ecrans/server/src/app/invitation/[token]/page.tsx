import { Suspense } from 'react'
import styles from '@/components/auth/auth.module.css'
import { AcceptInvitation } from './AcceptInvitation'

async function InvitationContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return <AcceptInvitation token={token} />
}

export default function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <main className={styles.page}>
      <Suspense fallback={<p>Chargement…</p>}>
        <InvitationContent params={params} />
      </Suspense>
    </main>
  )
}
