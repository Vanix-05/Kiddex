import { describe, expect, it } from 'vitest'
import {
  answerPoints,
  BIRD_ORDER,
  clearBirds,
  launch,
  launchOf,
  MAX_PULL,
  newRange,
  pullToward,
  settled,
  signFell,
  split,
  step,
  tieDown,
  towerPieces,
  towerTop,
  TOWER_X,
  type Range,
} from './range'

/** Fling one bird at a tower's sign and play the shot out. */
function shoot(r: Range, tower: number, kind = BIRD_ORDER[0]) {
  launch(r, kind, launchOf(pullToward(r.signRest[tower])))
  for (let i = 0; i < 900 && r.fallen < 0; i++) {
    step(r)
    if (i > 60 && settled(r)) break
  }
  clearBirds(r)
}

describe('towers', () => {
  it('every tower ends with one sign on top', () => {
    for (let t = 0; t < 4; t++) {
      const pieces = towerPieces(t)
      const sign = pieces.filter((p) => p.kind === 'sign')
      expect(sign).toHaveLength(1)
      expect(sign[0].y - sign[0].h / 2).toBe(towerTop(t))
    }
  })

  it('four towers stand still for 10 seconds when nothing hits them', () => {
    const r = newRange(4)
    for (let i = 0; i < 600; i++) expect(step(r)).toEqual([])
    expect(r.fallen).toBe(-1)
    r.signs.forEach((s, t) => expect(Math.hypot(s.position.x - r.signRest[t].x, s.position.y - r.signRest[t].y)).toBeLessThan(1))
  })

  it('2 or 3 answers: only that many towers', () => {
    expect(newRange(2).signs).toHaveLength(2)
    expect(newRange(3).signs).toHaveLength(3)
  })
})

describe('aiming', () => {
  it('the aim for each sign is a real pull (never past the slingshot’s reach)', () => {
    const r = newRange(4)
    r.signRest.forEach((p) => {
      const pull = pullToward(p)
      expect(Math.hypot(pull.x, pull.y)).toBeLessThanOrEqual(MAX_PULL + 0.01)
      expect(pull.x).toBeLessThan(0) // pulled back to the left: flies right
    })
  })

  it('a bird aimed at a sign makes THAT sign fall first (keys 1–4)', () => {
    for (let t = 0; t < TOWER_X.length; t++) {
      const r = newRange(4)
      shoot(r, t)
      expect(r.fallen).toBe(t)
    }
  })

  it('a short shot topples nothing: never an answer', () => {
    const r = newRange(4)
    launch(r, 'maya', launchOf({ x: -38, y: 6 }))
    for (let i = 0; i < 400; i++) step(r)
    expect(r.fallen).toBe(-1)
  })
})

describe('birds and Buddy Help', () => {
  it('the blue maya splits into three birds', () => {
    const r = newRange(4)
    const b = launch(r, 'split', launchOf(pullToward(r.signRest[1])))
    for (let i = 0; i < 20; i++) step(r)
    split(r, b)
    expect(r.birds).toHaveLength(3)
  })

  it('a tied-down tower never falls, even when hit square on', () => {
    const r = newRange(4)
    tieDown(r, 0)
    for (const kind of BIRD_ORDER) shoot(r, 0, kind)
    expect(signFell(r, 0)).toBe(false)
    expect(r.fallen).not.toBe(0)
  })

  it('fewer birds, more points (never below 60)', () => {
    expect(answerPoints(1)).toBe(150)
    expect(answerPoints(2)).toBe(120)
    expect(answerPoints(9)).toBe(60)
  })
})
