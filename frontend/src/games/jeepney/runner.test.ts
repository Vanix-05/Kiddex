import { describe, expect, it } from 'vitest'
import { ALL_OPEN, JEEP, laneX } from './road'
import { addRow, archStop, canGo, FIRST_RUN, newSim, nextRun, pressGo, RIGHT_COINS, scoreAnswer, tick, type Env, type Sim, type SimEvent } from './runner'

const env = (over: Partial<Env> = {}): Env => ({ h: 620, top: 120, signH: 70, open: ALL_OPEN, calm: false, rand: () => 0.5, ...over })

/** Runs the sim for ms (16 ms steps); returns every event. */
function run(sim: Sim, ms: number, e: Env) {
  const events: SimEvent[] = []
  for (let t = 0; t < ms; t += 16) events.push(...tick(sim, 16, e))
  return events
}

/** A sim with no things on the road (so nothing bumps it). */
const clear = (e: Env) => ({ ...e, rand: () => 0.99 })

describe('Jeepney runner', () => {
  it('drives a while before the first question shows', () => {
    const e = clear(env())
    const sim = newSim()
    expect(run(sim, 1000, e).some((ev) => ev.type === 'ask')).toBe(false)
    const events = run(sim, 4000, e)
    expect(events.filter((ev) => ev.type === 'ask')).toHaveLength(1)
    expect(sim.phase).toBe('ask')
    expect(sim.scroll).toBeGreaterThanOrEqual(FIRST_RUN)
  })

  it('stops the arches in front of the jeepney and waits (no timer)', () => {
    const e = clear(env())
    const sim = newSim()
    run(sim, 8000, e)
    expect(sim.phase).toBe('ask')
    expect(sim.archY).toBe(archStop(e))
    expect(sim.speed).toBe(0)
    run(sim, 60000, e)
    expect(sim.phase).toBe('ask')
    expect(sim.archY! + e.signH / 2).toBeLessThan(sim.jeepY - JEEP.h / 2)
  })

  it('takes GO! only once the arches show, then drives through its lane', () => {
    const e = clear(env())
    const sim = newSim(2)
    expect(pressGo(sim, e)).toBe(false)
    run(sim, 8000, e)
    expect(canGo(sim, e)).toBe(true)
    expect(pressGo(sim, e)).toBe(true)
    const events = run(sim, 3000, e)
    expect(events).toContainEqual({ type: 'pick', lane: 2 })
    expect(sim.phase).toBe('done')
    // Just past the arch, still on screen.
    expect(sim.jeepY).toBeLessThan(sim.archY!)
    expect(sim.jeepY - JEEP.h / 2).toBeGreaterThanOrEqual(e.top)
  })

  it('can zoom through without stopping (GO! while the arches are still coming)', () => {
    const e = clear(env())
    const sim = newSim(0)
    let went = false
    for (let t = 0; t < 8000 && !went; t += 16) {
      tick(sim, 16, e)
      if (sim.phase === 'ask' && canGo(sim, e)) went = pressGo(sim, e)
    }
    expect(went).toBe(true)
    expect(sim.speed).toBeGreaterThan(0)
    expect(run(sim, 3000, e)).toContainEqual({ type: 'pick', lane: 0 })
  })

  it('moves off a lane the buddy closed, and only steers into open lanes', () => {
    const e = clear(env())
    const sim = newSim(1)
    run(sim, 8000, e)
    const helped = { ...e, open: [true, false, true, true] }
    run(sim, 500, helped)
    expect(sim.lane).not.toBe(1)
    expect(sim.jeepX).toBe(laneX(sim.lane))
  })

  it('picks up coins and bumps into obstacles; a bump only resets the combo', () => {
    const e = clear(env())
    const sim = newSim(1)
    run(sim, 100, e)
    sim.combo = 3
    sim.things.push({ id: 900, kind: 'coin', lane: 1, y: sim.jeepY - 200 })
    sim.things.push({ id: 901, kind: 'pothole', lane: 1, y: sim.jeepY - 600 })
    const events = run(sim, 2500, e)
    expect(events.filter((ev) => ev.type === 'coin')).toHaveLength(1)
    expect(events.filter((ev) => ev.type === 'bump')).toHaveLength(1)
    expect(sim.coins).toBe(1)
    expect(sim.combo).toBe(1)
    expect(sim.phase).toBe('run')
  })

  it('scores answers: a right one grows the combo, a wrong one resets it', () => {
    const sim = newSim()
    scoreAnswer(sim, true)
    expect(sim.combo).toBe(2)
    expect(sim.coins).toBe(RIGHT_COINS * 2)
    scoreAnswer(sim, false)
    expect(sim.combo).toBe(1)
  })

  it('never blocks more than two lanes in a row of things', () => {
    let seed = 1
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let k = 0; k < 200; k++) {
      const sim = newSim()
      addRow(sim, rand)
      const blocked = new Set(sim.things.filter((t) => t.kind !== 'coin').map((t) => t.lane))
      expect(blocked.size).toBeGreaterThanOrEqual(1)
      expect(blocked.size).toBeLessThanOrEqual(2)
      for (const c of sim.things.filter((t) => t.kind === 'coin')) expect(blocked.has(c.lane)).toBe(false)
    }
  })

  it('starts the next run after an answer, and the old arches drive away', () => {
    const e = clear(env())
    const sim = newSim(2)
    run(sim, 8000, e)
    pressGo(sim, e)
    run(sim, 3000, e)
    nextRun(sim)
    run(sim, 4000, e)
    expect(sim.phase === 'run' || sim.phase === 'ask').toBe(true)
    expect(sim.jeepY).toBeGreaterThan(e.h / 2)
  })
})
