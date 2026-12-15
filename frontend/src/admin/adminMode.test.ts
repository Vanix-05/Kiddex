import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearAdminMode, getAdminMode, handOff, minutesLeft, setAdminMode, takeHandOff } from './adminMode'

/** A tiny stand-in for localStorage / sessionStorage (tests run without a browser). */
function memoryStorage(): Storage {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  }
}

const teacher = { id: 't1', name: 'Ms. Cruz', email: 'cruz@kiddex.test' }

describe('adminMode', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    vi.stubGlobal('sessionStorage', memoryStorage())
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('hands the token to the new tab once, then forgets it', () => {
    handOff('tok', { teacher, endsAt: '2026-12-14T13:35:00Z' })
    expect(takeHandOff()).toEqual({ token: 'tok', teacher, endsAt: '2026-12-14T13:35:00Z' })
    expect(takeHandOff()).toBeNull()
    expect(localStorage.length).toBe(0)
  })

  it('passes on the section opened from the School overview (and drops an empty one)', () => {
    handOff('tok', { teacher, endsAt: '2026-12-14T13:35:00Z', sectionId: 's9' })
    expect(takeHandOff()?.sectionId).toBe('s9')
    handOff('tok', { teacher, endsAt: '2026-12-14T13:35:00Z', sectionId: '' })
    expect(takeHandOff()).toEqual({ token: 'tok', teacher, endsAt: '2026-12-14T13:35:00Z' })
  })

  it('refuses a hand-off older than a minute (and deletes it)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-14T13:00:00Z'))
    handOff('tok', { teacher, endsAt: '2026-12-14T13:30:00Z' })
    vi.setSystemTime(new Date('2026-12-14T13:01:01Z'))
    expect(takeHandOff()).toBeNull()
    expect(localStorage.length).toBe(0)
  })

  it('refuses a broken hand-off', () => {
    localStorage.setItem('kiddex.adminModeHandoff', '{not json')
    expect(takeHandOff()).toBeNull()
    localStorage.setItem('kiddex.adminModeHandoff', JSON.stringify({ teacher, endsAt: 'x', at: Date.now() }))
    expect(takeHandOff()).toBeNull()
  })

  it('keeps this tab’s Admin mode until cleared', () => {
    expect(getAdminMode()).toBeNull()
    setAdminMode({ teacher, endsAt: '2026-12-14T13:30:00Z' })
    expect(getAdminMode()?.teacher.name).toBe('Ms. Cruz')
    clearAdminMode()
    expect(getAdminMode()).toBeNull()
  })

  it('counts whole minutes left, rounded up, never below 0', () => {
    const now = Date.parse('2026-12-14T13:00:00Z')
    expect(minutesLeft('2026-12-14T13:30:00Z', now)).toBe(30)
    expect(minutesLeft('2026-12-14T13:00:01Z', now)).toBe(1)
    expect(minutesLeft('2026-12-14T12:59:00Z', now)).toBe(0)
    expect(minutesLeft('nonsense', now)).toBe(0)
  })
})
