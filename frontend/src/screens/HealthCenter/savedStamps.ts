import { STATIONS, type StationId } from './healthCenterData'

/**
 * The stations a Student finished, kept on this device until all 4 are done,
 * so leaving the Health Center halfway doesn't lose them. One list per Student
 * (by username), so a shared phone keeps each Student's own stamps.
 * A station left halfway still starts over (each one is short).
 */
const KEY = 'kiddex.healthCenter.stamps.'

/** localStorage, or a stand-in in tests. */
export type StampStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const device = (): StampStore => localStorage

export function loadStamps(who: string | undefined, store: () => StampStore = device): StationId[] {
  if (!who) return []
  try {
    const raw: unknown = JSON.parse(store().getItem(KEY + who) ?? '[]')
    if (!Array.isArray(raw)) return []
    return STATIONS.map((s) => s.id).filter((id) => raw.includes(id))
  } catch {
    return []
  }
}

export function saveStamps(who: string | undefined, stamps: readonly StationId[], store: () => StampStore = device) {
  if (!who) return
  try {
    if (stamps.length) store().setItem(KEY + who, JSON.stringify(stamps))
    else store().removeItem(KEY + who)
  } catch {
    // Private mode or full storage: the stamps just last for this visit.
  }
}
