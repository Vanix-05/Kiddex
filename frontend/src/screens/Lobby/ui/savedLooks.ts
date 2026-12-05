import { cleanLook, type Look } from '../../../setup/customizeData'
import type { RoomIconName } from './roomIcons'

export const SAVED_LOOKS_KEY = 'kiddex.room.savedLooks'
export const LEGACY_SLOT_KEY = 'kiddex.room.savedSlot'

export interface SavedLookPreset {
  id: string
  label: string
  icon: RoomIconName
}

/** The 6 numbered outfit presets moved from the old My Room lockers into Dress Up's Saved Looks. */
export const SAVED_LOOK_PRESETS: readonly SavedLookPreset[] = [
  { id: '#01', label: 'Swim', icon: 'swim' },
  { id: '#02', label: 'Outdoor', icon: 'outdoor' },
  { id: '#03', label: 'School', icon: 'school' },
  { id: '#04', label: 'Party', icon: 'party' },
  { id: '#05', label: 'Magic', icon: 'magic' },
  { id: '#06', label: 'Sports', icon: 'sports' },
]

function parseLegacySlotIndex(raw: string | null): number {
  if (!raw) return 3
  const index = Number.parseInt(raw.replace('#', ''), 10) - 1
  return index >= 0 && index < SAVED_LOOK_PRESETS.length ? index : 3
}

/**
 * Reads the 6 Saved Looks slots and active slot index.
 * If only the legacy `kiddex.room.savedSlot` exists (from before the Locker update),
 * the player's current look is placed in that numbered preset slot so nothing is lost.
 */
export function readSavedLooks(currentLook: Look): { slots: (Look | null)[]; selected: number } {
  const slots = Array.from({ length: SAVED_LOOK_PRESETS.length }, () => null as Look | null)
  let selected = 3
  try {
    selected = parseLegacySlotIndex(localStorage.getItem(LEGACY_SLOT_KEY))
    const stored = localStorage.getItem(SAVED_LOOKS_KEY)
    if (stored) {
      const parsed: unknown = JSON.parse(stored)
      if (Array.isArray(parsed)) {
        const mapped = slots.map((_, index) => {
          const entry = parsed[index]
          return entry && typeof entry === 'object' ? cleanLook(entry) : null
        })
        return { slots: mapped, selected }
      }
    }
    slots[selected] = cleanLook(currentLook)
  } catch {
    slots[selected] = cleanLook(currentLook)
  }
  return { slots, selected }
}

/** Persists the 6 Saved Looks slots and active preset id (`#01`..`#06`). Returns false if storage fails. */
export function writeSavedLooks(slots: readonly (Look | null)[], selectedIndex: number): boolean {
  try {
    localStorage.setItem(SAVED_LOOKS_KEY, JSON.stringify(slots))
    const preset = SAVED_LOOK_PRESETS[selectedIndex]
    if (preset) localStorage.setItem(LEGACY_SLOT_KEY, preset.id)
    return true
  } catch {
    return false
  }
}

/** Persists the selected preset id (`#01`..`#06`) without altering stored outfits. */
export function writeSelectedLookSlot(selectedIndex: number): void {
  try {
    const preset = SAVED_LOOK_PRESETS[selectedIndex]
    if (preset) localStorage.setItem(LEGACY_SLOT_KEY, preset.id)
  } catch {
    // Ignore storage issues.
  }
}
