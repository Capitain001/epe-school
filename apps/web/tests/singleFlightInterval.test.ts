import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { startSingleFlightInterval } from '../src/lib/scheduling/singleFlightInterval.ts'

describe('startSingleFlightInterval', () => {
  it('ne lance pas un second tour tant que le premier tourne', async () => {
    let calls = 0
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    const handle = startSingleFlightInterval(async () => { calls += 1; await gate }, 1_000_000)
    const first = handle.runNow()
    await handle.runNow() // ignoré : tour en cours
    assert.equal(calls, 1)
    release()
    await first
    await handle.runNow()
    assert.equal(calls, 2)
    handle.stop()
  })

  it('signale une erreur sans arrêter la boucle', async () => {
    const errors: unknown[] = []
    let calls = 0
    const handle = startSingleFlightInterval(async () => { calls += 1; throw new Error('boum') }, 1_000_000, (e) => errors.push(e))
    await handle.runNow()
    await handle.runNow()
    assert.equal(calls, 2)
    assert.equal(errors.length, 2)
    handle.stop()
  })

  it('s’arrête avec stop() et se déclenche à l’intervalle', async () => {
    let calls = 0
    const handle = startSingleFlightInterval(async () => { calls += 1 }, 10)
    await new Promise((resolve) => setTimeout(resolve, 55))
    handle.stop()
    const seen = calls
    assert.ok(seen >= 2)
    await new Promise((resolve) => setTimeout(resolve, 40))
    assert.equal(calls, seen)
  })
})
