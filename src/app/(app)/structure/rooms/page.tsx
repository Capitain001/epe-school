import { Suspense } from 'react'
import { StructureError, StructureLoading, StructureShell } from '@/components/structure/StructureShell'
import { getRoomsAction } from '@/services/room'
import RoomsManager from './RoomsManager'

async function RoomsContent() {
  const rooms = await getRoomsAction()
  if ('error' in rooms) return <StructureError title="Salles" message={rooms.error ?? 'Données indisponibles.'} />

  return (
    <StructureShell title="Salles" description="Les salles serviront à planifier l’emploi du temps.">
      <RoomsManager rooms={rooms.data} />
    </StructureShell>
  )
}

export default function RoomsPage() {
  return (
    <Suspense fallback={<StructureLoading />}>
      <RoomsContent />
    </Suspense>
  )
}
