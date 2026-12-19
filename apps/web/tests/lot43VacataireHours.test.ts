import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  computeVacataireHours,
  listDatesInMonthForDayOfWeek,
} from '../src/modules/teacher/vacataireHoursPolicy.ts'

describe('Lot 4.3 — computeVacataireHours', () => {
  it('liste toutes les occurrences d’un jour de la semaine dans le mois', () => {
    // Décembre 2026 : les lundis sont 7, 14, 21, 28
    assert.deepEqual(listDatesInMonthForDayOfWeek('2026-12', 1), [
      '2026-12-07',
      '2026-12-14',
      '2026-12-21',
      '2026-12-28',
    ])
  })

  it('applique CANCELED, SUBSTITUTED, MOVED et distingue confirmé (LessonLog) vs à confirmer', () => {
    const rows = computeVacataireHours({
      month: '2026-12',
      teachers: [
        { id: 't1', name: 'ADJO Koffi', employmentType: 'VACATAIRE' },
        { id: 't2', name: 'BOCO Ama', employmentType: 'VACATAIRE' },
      ],
      slots: [
        // 4 lundis de 2 h (120 min) pour t1
        { id: 's1', teacherId: 't1', dayOfWeek: 1, startTime: '08:00', endTime: '10:00' },
      ],
      exceptions: [
        // 7 déc : annulé
        { slotId: 's1', date: '2026-12-07', kind: 'CANCELED', substituteTeacherId: null },
        // 14 déc : remplacé par t2
        { slotId: 's1', date: '2026-12-14', kind: 'SUBSTITUTED', substituteTeacherId: 't2' },
        // 21 déc : déplacé sur une période de 1 h 30 (90 min)
        {
          slotId: 's1',
          date: '2026-12-21',
          kind: 'MOVED',
          substituteTeacherId: null,
          movedStartTime: '14:00',
          movedEndTime: '15:30',
        },
      ],
      lessonLogs: [
        // 14 déc loggé → 2 h confirmées pour t2
        { slotId: 's1', date: '2026-12-14' },
        // 21 déc loggé → 1,5 h confirmées pour t1
        { slotId: 's1', date: '2026-12-21' },
        // 28 déc NON loggé → 2 h « à confirmer » pour t1
      ],
    })

    const t1 = rows.find((r) => r.teacherId === 't1')!
    const t2 = rows.find((r) => r.teacherId === 't2')!

    assert.equal(t1.canceledSessions, 1)
    assert.equal(t1.confirmedHours, 1.5)
    assert.equal(t1.confirmedSessions, 1)
    assert.equal(t1.unconfirmedHours, 2)
    assert.equal(t1.unconfirmedSessions, 1)

    assert.equal(t2.substitutedInSessions, 1)
    assert.equal(t2.confirmedHours, 2)
    assert.equal(t2.confirmedSessions, 1)
    assert.equal(t2.unconfirmedHours, 0)
  })
})
