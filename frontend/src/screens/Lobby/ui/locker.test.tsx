import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  if (typeof globalThis.window === 'undefined') {
    Object.defineProperty(globalThis, 'window', {
      value: {
        matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
      },
      configurable: true,
    })
  }
})

import { sampleMission } from '../../../games/dev/sampleCards'
import { DressUp } from './DressUp'
import { Hud } from './Hud'
import { MyRoomPanel } from './MyRoomPanel'
import { ShopWindow } from '../shop/ShopWindow'
import { StarShopCard } from './StarShopCard'
import { LEGACY_SLOT_KEY, SAVED_LOOKS_KEY, SAVED_LOOK_PRESETS, readSavedLooks, writeSavedLooks, writeSelectedLookSlot } from './savedLooks'

function installMemoryStorage() {
  const store = new Map<string, string>()
  const storage = {
    get length() {
      return store.size
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    removeItem: (key: string) => {
      store.delete(key)
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value))
    },
  }
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
  return store
}

const sampleStudent = {
  name: 'Ana',
  avatar: 'girl' as const,
  buddy: 'fox' as const,
  buddyName: 'Fox',
  look: { hair: 'ginger', shirt: 'mint', youExtra: 'flower', buddyColor: 'purple', buddyExtra: 'scarf' },
}

const sampleProgress = {
  level: 4,
  xp: 120,
  xpGoal: 200,
  stars: 45,
  streakDays: 3,
}

describe('Saved Looks presets and storage migration', () => {
  beforeEach(() => {
    installMemoryStorage()
  })

  afterEach(() => {
    delete (globalThis as { localStorage?: unknown }).localStorage
  })

  it('keeps the 6 numbered outfit presets (#01..#06)', () => {
    expect(SAVED_LOOK_PRESETS.map((p) => `${p.id} ${p.label}`)).toEqual([
      '#01 Swim',
      '#02 Outdoor',
      '#03 School',
      '#04 Party',
      '#05 Magic',
      '#06 Sports',
    ])
  })

  it('migrates legacy savedSlot into the matching preset without losing the current outfit', () => {
    localStorage.setItem(LEGACY_SLOT_KEY, '#02')
    const current = { hair: 'ginger', shirt: 'mint' }
    const loaded = readSavedLooks(current)
    expect(loaded.selected).toBe(1)
    expect(loaded.slots[1]).toEqual(current)
    expect(loaded.slots.filter(Boolean)).toHaveLength(1)
  })

  it('persists saved outfits and remembers the selected slot across reopen', () => {
    const slots = [
      { hair: 'brown', shirt: 'red' },
      null,
      { hair: 'black', shirt: 'blue' },
      null,
      null,
      null,
    ]
    expect(writeSavedLooks(slots, 0)).toBe(true)
    expect(localStorage.getItem(SAVED_LOOKS_KEY)).toBeTruthy()
    expect(localStorage.getItem(LEGACY_SLOT_KEY)).toBe('#01')

    const loaded = readSavedLooks({ hair: 'ginger' })
    expect(loaded.selected).toBe(0)
    expect(loaded.slots[0]).toEqual({ hair: 'brown', shirt: 'red' })
    expect(loaded.slots[2]).toEqual({ hair: 'black', shirt: 'blue' })

    writeSelectedLookSlot(2)
    expect(readSavedLooks({ hair: 'ginger' }).selected).toBe(2)
  })
})

describe('Locker screen and player-facing copy', () => {
  it('renames My Room to Locker in Lobby HUD and StarShopCard', () => {
    const hudHtml = renderToStaticMarkup(
      <Hud
        student={{ ...sampleProgress, name: 'Ana' }}
        headUrl="/head.png"
        mission={sampleMission('none')}
        classmatesHere={2}
        zoom="close"
        showHint={false}
        onStart={() => {}}
        onMission={() => {}}
        onMyRoom={() => {}}
        onAllGames={() => {}}
        onZoom={() => {}}
        onSettings={() => {}}
        onEmote={() => {}}
      />,
    )
    expect(hudHtml).toContain('Locker')
    expect(hudHtml).not.toContain('My Room')

    const shopCardHtml = renderToStaticMarkup(<StarShopCard onGo={() => {}} onClose={() => {}} />)
    expect(shopCardHtml).toContain('Moved to Locker')
    expect(shopCardHtml).toContain('Go to Locker')
    expect(shopCardHtml).not.toContain('My Room')
  })

  it('renders Locker room with active Decorate mode, Names toggle, no zoom buttons, and required controls', () => {
    const html = renderToStaticMarkup(
      <MyRoomPanel
        student={sampleStudent}
        progress={sampleProgress}
        headUrl="/head.png"
        onClose={() => {}}
        onPlay={() => {}}
        onSaveLook={() => {}}
      />,
    )
    expect(html).toContain('LOCKER')
    expect(html).toContain('Names')
    expect(html).toContain('Open Dress Up')
    expect(html).toContain('Open Star Shop')
    expect(html).toContain('Decorate')
    expect(html).not.toContain('Decorate ·')
    expect(html).not.toContain('Zoom in')
    expect(html).not.toContain('Zoom out')
    expect(html).toContain('Stats')
    expect(html).toContain('Snapshot')
    expect(html).toContain('Lobby')
    expect(html).toContain('PLAY')
    expect(html).toContain('Lv. 4')
    expect(html).toContain('120 / 200 XP')
    expect(html).toContain('45')
    expect(html).not.toContain('★')
    expect(html).not.toContain('My Room')
  })

  it('renders Dress Up with Locker back button and Saved Looks toggle', () => {
    const html = renderToStaticMarkup(<DressUp student={sampleStudent} level={4} onSave={() => {}} onBack={() => {}} />)
    expect(html).toContain('<span>Locker</span>')
    expect(html).toContain('Saved Looks')
    expect(html).toContain('Save my look')
  })

  it('renders full-screen Star Shop with Cream Rug Claim Free and all Coming Soon Room previews', () => {
    const html = renderToStaticMarkup(<ShopWindow stars={45} ownedRoomItems={['stool', 'smallPlant', 'lowShelf']} onClose={() => {}} />)
    expect(html).toContain('Star Shop')
    expect(html).toContain('Back')
    expect(html).toContain('Room')
    expect(html).toContain('Looks')
    expect(html).toContain('Emojis')
    expect(html).toContain('45')
    expect(html).toContain('Cream Rug')
    expect(html).toContain('Claim Free')
    expect(html).toContain('Beanbag')
    expect(html).toContain('Bamboo Bench')
    expect(html).toContain('Bookcase')
    expect(html).toContain('Storage Chest')
    expect(html).toContain('Desk Lamp')
    expect(html).toContain('Hanging Plant')
    expect(html).toContain('Banig Mat')
    expect(html).toContain('Coming Soon')

    const claimedHtml = renderToStaticMarkup(
      <ShopWindow stars={45} ownedRoomItems={['stool', 'smallPlant', 'lowShelf', 'rug']} onClose={() => {}} />,
    )
    expect(claimedHtml).toContain('Claimed ✓')
  })
})
