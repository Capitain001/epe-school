import { redirect } from 'next/navigation'

// La navigation latérale remplace l'ancien sommaire : on ouvre la première étape.
export default function StructurePage() {
  redirect('/academic-years')
}
