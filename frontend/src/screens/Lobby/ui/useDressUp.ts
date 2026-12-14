import { useState } from 'react'
import type { ClothSlot } from '../../../companions/wardrobe/thumbs'
import type { Avatar } from '../../../setup/avatar'
import {
  findItem,
  isUnlocked,
  kidLook,
  lookBuddyColor,
  lookBuddyExtras,
  lookSparkyExtras,
  pickFor,
  roomItemsFor,
  type CustomizeItem,
  type Look,
  type LookKey,
  type WardrobeKey,
} from '../../../setup/customizeData'

/**
 * My Room's Dress Up: everything it DOES, with no styling, so the look of
 * DressUp.tsx / DressUp.module.css can change without touching this.
 * - The tabs, and for each tab its style items and color items (the Bridge's
 *   items plus the My Room ones: customizeData's roomItemsFor).
 * - A draft look: picks change only the draft until "Save my look".
 * - Items with a `level` are locked below that level, and items with a `badge` until that
 *   island building is finished (the backend checks both too).
 * - The doctor coat is always white: no color row for it.
 * - Sides: You (the kid), the Buddy (its color and extras) and, once earned at the
 *   Space Center, Sparky (extras only: no tuned colors for him).
 * - Saving keeps Dress Up open and says so (`justSaved`); the Student leaves with Room.
 */

export type DressUpTab = 'hair' | 'top' | 'bottom' | 'shoes' | 'eyes' | 'extras' | 'buddyColor' | 'buddyExtras' | 'sparkyExtras'

/** Who is being dressed: the kid (You), the buddy, or Sparky. */
export type DressUpSide = 'you' | 'buddy' | 'sparky'

/** Each side's tabs, in order (the first opens when the side is picked). */
export const DRESS_UP_TABS: Record<DressUpSide, readonly DressUpTab[]> = {
  you: ['hair', 'top', 'bottom', 'shoes', 'eyes', 'extras'],
  buddy: ['buddyColor', 'buddyExtras'],
  sparky: ['sparkyExtras'],
}

/** Each tab's style key and color key (Extras has no colors). */
const TAB_KEYS: Record<DressUpTab, { style: LookKey; color?: WardrobeKey }> = {
  hair: { style: 'hairStyle', color: 'hair' },
  top: { style: 'top', color: 'shirt' },
  bottom: { style: 'bottom', color: 'bottomColor' },
  shoes: { style: 'shoes', color: 'shoesColor' },
  eyes: { style: 'eyes', color: 'eyeColor' },
  extras: { style: 'youExtra' },
  // The buddy's colors are whole looks (each buddy has its own tuned palette), so they're style tiles.
  buddyColor: { style: 'buddyColor' },
  buddyExtras: { style: 'buddyExtra' },
  sparkyExtras: { style: 'sparkyExtra' },
}

/** The clothes thumbnail slot for a tab (null for hair, eyes and extras). */
export const clothSlot = (tab: DressUpTab): ClothSlot | null => (tab === 'top' || tab === 'bottom' || tab === 'shoes' ? tab : null)

export interface DressUpItem {
  item: CustomizeItem
  picked: boolean
  locked: boolean
}

export function useDressUp({
  avatar,
  saved,
  level,
  badges = [],
  owned = [],
  onSave,
}: {
  avatar: Avatar
  saved: Look
  level: number
  /** Island buildings finished: their items are unlocked. */
  badges?: readonly string[]
  /** Star Shop items bought: their Dress Up items are unlocked. */
  owned?: readonly string[]
  onSave: (look: Look) => void
}) {
  const [side, setSideState] = useState<DressUpSide>('you')
  const [tab, setTab] = useState<DressUpTab>('top')
  const [draft, setDraft] = useState<Look>(saved)
  /** The last locked item tapped (shows "Unlocks at Lv N", or the building to finish). */
  const [lockedTap, setLockedTap] = useState<CustomizeItem | null>(null)
  /** Goes up on every pick: the kid hops. */
  const [picks, setPicks] = useState(0)
  /** True right after Save my look, until the next change: "Saved!". */
  const [justSaved, setJustSaved] = useState(false)

  const { style, color } = TAB_KEYS[tab]

  /** The picked id for a key: the draft's, or this kid's default (None for Extras). */
  const pickedId = (key: LookKey) => {
    if (key === 'youExtra') return findItem(key, draft.youExtra) ? draft.youExtra! : 'none'
    if (key === 'buddyExtra') return findItem(key, draft.buddyExtra) ? draft.buddyExtra! : 'none'
    if (key === 'sparkyExtra') return findItem(key, draft.sparkyExtra) ? draft.sparkyExtra! : 'none'
    if (key === 'buddyColor') return lookBuddyColor(draft) ?? 'original'
    return pickFor(draft, key as WardrobeKey, avatar)
  }

  const list = (key: LookKey): DressUpItem[] =>
    roomItemsFor(key, avatar).map((item) => ({ item, picked: item.id === pickedId(key), locked: !isUnlocked(item, level, badges, owned) }))

  const styles = list(style)
  // Bald: no hair, so no hair color.
  // The doctor coat and the Star Shop's party top and star sneakers keep their own colors.
  const ownColors = (tab === 'top' && ['doctorcoat', 'partytop'].includes(pickedId('top'))) || (tab === 'shoes' && pickedId('shoes') === 'starsneakers')
  const colors = color && !(tab === 'hair' && pickedId('hairStyle') === 'bald') && !ownColors ? list(color) : []

  const pick = (key: LookKey, entry: DressUpItem) => {
    if (entry.locked) {
      setLockedTap(entry.item)
      return
    }
    setLockedTap(null)
    if (entry.picked) return
    setDraft((d) => ({ ...d, [key]: entry.item.id }))
    setPicks((n) => n + 1)
    setJustSaved(false)
  }

  const changed = JSON.stringify(draft) !== JSON.stringify(saved)

  return {
    side,
    /** Switches between dressing the kid and the buddy (opens that side's first tab). */
    setSide: (s: DressUpSide) => {
      if (s === side) return
      setSideState(s)
      setTab(DRESS_UP_TABS[s][0])
      setLockedTap(null)
    },
    tabs: DRESS_UP_TABS[side],
    tab,
    setTab: (t: DressUpTab) => {
      setTab(t)
      setLockedTap(null)
    },
    /** The draft drawn on the kid (KidRig). */
    draft,
    kid: kidLook(draft, avatar),
    /** The draft's buddy color and extras (drawn on the buddy). */
    buddyColor: lookBuddyColor(draft),
    buddyExtras: lookBuddyExtras(draft),
    /** The draft's extras on Sparky. */
    sparkyExtras: lookSparkyExtras(draft),
    picks,
    styles,
    colors,
    pickStyle: (entry: DressUpItem) => pick(style, entry),
    pickColor: (entry: DressUpItem) => color && pick(color, entry),
    lockedTap,
    changed,
    justSaved,
    /** Back to the saved look. */
    undo: () => {
      setDraft(saved)
      setLockedTap(null)
    },
    load: (look: Look) => {
      setDraft(look)
      setLockedTap(null)
      setJustSaved(false)
      setPicks((n) => n + 1)
    },
    /** Saves the draft. Dress Up stays open. */
    save: () => {
      if (!changed) return
      onSave(draft)
      setLockedTap(null)
      setJustSaved(true)
    },
  }
}
