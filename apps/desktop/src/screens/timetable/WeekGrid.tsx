import { Icon } from '@epe/client/ui'
import { formatDuration, gridBounds, slotPlacement, subjectHue } from '../../lib/timetableGrid'

export type WeekSlot = {
  id: string
  dayOfWeek: number
  startTime: string
  endTime: string
  subject: { id: string; name: string }
  teacherName: string
  roomName: string | null
}

const HOUR_HEIGHT = 56

/** Semaine type d'une classe : un jour par colonne, un bloc coloré par séance (couleur = matière). */
export function WeekGrid({
  slots,
  days,
  onRemove,
}: {
  slots: WeekSlot[]
  days: readonly { value: number; label: string }[]
  onRemove: (slot: WeekSlot) => void
}) {
  const bounds = gridBounds(slots)
  const hours = Array.from({ length: bounds.endHour - bounds.startHour + 1 }, (_, index) => bounds.startHour + index)
  const height = (bounds.endHour - bounds.startHour) * HOUR_HEIGHT

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[44rem]">
        <div className="grid grid-cols-[3rem_repeat(6,minmax(0,1fr))] border-b border-[var(--border)] text-xs font-medium text-[var(--muted)]">
          <span />
          {days.map((day) => (
            <span key={day.value} className="px-2 pb-2 text-center">{day.label}</span>
          ))}
        </div>
        <div className="grid grid-cols-[3rem_repeat(6,minmax(0,1fr))]" style={{ height }}>
          <div className="relative">
            {hours.slice(0, -1).map((hour) => (
              <span
                key={hour}
                className="absolute right-2 -translate-y-1/2 text-[11px] tabular-nums text-[var(--muted)]"
                style={{ top: (hour - bounds.startHour) * HOUR_HEIGHT + (hour === bounds.startHour ? 8 : 0) }}
              >
                {hour} h
              </span>
            ))}
          </div>
          {days.map((day) => (
            <div key={day.value} className="relative border-l border-[var(--border)]">
              {hours.slice(1, -1).map((hour) => (
                <span
                  key={hour}
                  className="absolute inset-x-0 border-t border-dashed border-[var(--border)]/70"
                  style={{ top: (hour - bounds.startHour) * HOUR_HEIGHT }}
                />
              ))}
              {slots
                .filter((slot) => slot.dayOfWeek === day.value)
                .map((slot) => {
                  const place = slotPlacement(slot, bounds)
                  const hue = subjectHue(slot.subject.id)
                  const compact = place.minutes <= 50
                  return (
                    <div
                      key={slot.id}
                      className="group absolute inset-x-1 overflow-hidden rounded-xs border-l-[3px] px-2 py-1 text-xs leading-tight"
                      style={{
                        top: `${place.top}%`,
                        height: `calc(${place.height}% - 2px)`,
                        background: `color-mix(in srgb, hsl(${hue} 70% 50%) 14%, var(--background))`,
                        borderColor: `hsl(${hue} 60% 48%)`,
                      }}
                      title={`${slot.subject.name} · ${slot.startTime}–${slot.endTime} (${formatDuration(place.minutes)}) · ${slot.teacherName}${slot.roomName ? ` · ${slot.roomName}` : ''}`}
                    >
                      <p className="truncate font-medium">{slot.subject.name}</p>
                      {!compact && <p className="truncate text-[var(--muted)]">{slot.teacherName}</p>}
                      <p className="truncate tabular-nums text-[var(--muted)]">
                        {slot.startTime}–{slot.endTime}
                        {slot.roomName ? ` · ${slot.roomName}` : ''}
                      </p>
                      <button
                        onClick={() => onRemove(slot)}
                        className="absolute right-0.5 top-0.5 rounded-xs bg-[var(--background)]/80 p-0.5 text-[var(--muted)] opacity-0 transition hover:text-[var(--danger)] focus-visible:opacity-100 group-hover:opacity-100"
                        aria-label={`Retirer ${slot.subject.name} du ${day.label}`}
                      >
                        <Icon name="x" size={13} />
                      </button>
                    </div>
                  )
                })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
