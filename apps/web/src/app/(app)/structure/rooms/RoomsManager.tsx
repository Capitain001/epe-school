'use client'

import EntityManager from '@/components/structure/EntityManager'
import { optNum, text } from '@/components/structure/values'
import { createRoomAction, deleteRoomAction, updateRoomAction, type GetRoomsDto } from '@/services/room'

export default function RoomsManager({ rooms }: { rooms: GetRoomsDto }) {
  return (
    <EntityManager
      title="Salles"
      singular="une salle"
      emptyText="Aucune salle n’a encore été créée."
      items={rooms}
      columns={[
        { header: 'Salle', cell: (r) => r.name },
        { header: 'Capacité', cell: (r) => (r.capacity ? `${r.capacity} places` : '—'), className: 'text-muted-foreground' },
      ]}
      fields={[
        { name: 'name', label: 'Nom (ex. Salle 1)', required: true, maxLength: 100 },
        { name: 'capacity', label: 'Capacité (places)', type: 'number', min: 1, step: 1 },
      ]}
      describe={(room) => ({ title: room.name, subtitle: room.capacity ? `${room.capacity} places` : undefined })}
      toValues={(room) => ({ name: room.name, capacity: room.capacity ? String(room.capacity) : '' })}
      onCreate={(v) => createRoomAction({ name: text(v.name), capacity: optNum(v.capacity) })}
      onUpdate={(id, v) => updateRoomAction({ roomId: id, data: { name: text(v.name), capacity: optNum(v.capacity) } })}
      onDelete={(id) => deleteRoomAction({ roomId: id })}
    />
  )
}
