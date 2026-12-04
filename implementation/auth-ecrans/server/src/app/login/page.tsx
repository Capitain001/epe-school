'use client'
import { useRouter } from 'next/navigation'
import { LoginForm } from '@/components/auth/LoginForm'
import { webApiFetch } from '@/components/auth/webApiFetch'
import styles from '@/components/auth/auth.module.css'

export default function LoginPage() {
  const router = useRouter()
  return (
    <main className={styles.page}>
      <h1>Connexion</h1>
      <LoginForm apiFetch={webApiFetch} onSchoolSelected={() => router.push('/')} />
    </main>
  )
}
