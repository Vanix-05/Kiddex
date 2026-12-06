import { describe, expect, it } from 'vitest'
import { loadStamps, saveStamps, type StampStore } from './savedStamps'

/** A stand-in for localStorage. */
function memoryStore() {
  const data = new Map<string, string>()
  const store: StampStore = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  }
  return { data, get: () => store }
}

describe('saved Health Center stamps', () => {
  it('keeps each Student’s stamps apart', () => {
    const s = memoryStore()
    saveStamps('ana', ['bodyMap', 'washHands'], s.get)
    saveStamps('ben', ['whatToDo'], s.get)
    expect(loadStamps('ana', s.get)).toEqual(['bodyMap', 'washHands'])
    expect(loadStamps('ben', s.get)).toEqual(['whatToDo'])
  })

  it('forgets them when cleared, and ignores junk', () => {
    const s = memoryStore()
    saveStamps('ana', ['bodyMap'], s.get)
    saveStamps('ana', [], s.get)
    expect(loadStamps('ana', s.get)).toEqual([])
    s.data.set('kiddex.healthCenter.stamps.ben', '{"nope":1}')
    expect(loadStamps('ben', s.get)).toEqual([])
    s.data.set('kiddex.healthCenter.stamps.cy', '["bodyMap","fake"]')
    expect(loadStamps('cy', s.get)).toEqual(['bodyMap'])
    s.data.set('kiddex.healthCenter.stamps.dee', 'not json')
    expect(loadStamps('dee', s.get)).toEqual([])
  })

  it('saves nothing without a Student, and survives no storage', () => {
    const s = memoryStore()
    saveStamps(undefined, ['bodyMap'], s.get)
    expect(s.data.size).toBe(0)
    const broken = () => {
      throw new Error('no storage')
    }
    expect(loadStamps('ana', broken)).toEqual([])
    expect(() => saveStamps('ana', ['bodyMap'], broken)).not.toThrow()
  })
})
