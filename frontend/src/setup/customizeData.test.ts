import { describe, expect, it } from 'vitest'
import { bridgeItems, cleanLook, isUnlocked, ITEMS, itemsFor, lookBuddyExtras, lookYouExtras, pickFor, roomItemsFor, type LookKey } from './customizeData'

const keys = Object.keys(ITEMS) as LookKey[]

describe('Customize Bridge: basic items only, nothing locked', () => {
  it('no Bridge item has a level', () => {
    for (const key of keys) for (const item of bridgeItems(key)) expect(item).not.toHaveProperty('level')
  })

  it('the Bridge has no My Room items (cap, sunglasses, headphones, crown)', () => {
    for (const key of keys) {
      for (const kid of ['girl', 'boy'] as const) {
        const ids = itemsFor(key, kid).map((i) => i.id)
        for (const id of ['cap', 'sunglasses', 'headphones', 'crown']) expect(ids).not.toContain(id)
      }
    }
  })

  it('Purple, Red and Gold can be picked', () => {
    expect(cleanLook({ hair: 'purple', shirt: 'red', buddyColor: 'gold' })).toEqual({ hair: 'purple', shirt: 'red', buddyColor: 'gold' })
    expect(cleanLook({ shirt: 'purple' })).toEqual({ shirt: 'purple' })
  })

  it('an unknown saved item is dropped, with no crash', () => {
    const old = { youExtra: 'jetpack', buddyExtra: 'crown', hair: 'black' }
    expect(cleanLook(old)).toEqual({ hair: 'black' })
    expect(lookYouExtras(old)).toEqual([])
    expect(lookBuddyExtras(old)).toEqual([])
  })
})

describe('My Room Dress Up: more items, some locked by level', () => {
  it('has every Bridge item plus the room ones', () => {
    for (const kid of ['girl', 'boy'] as const) {
      const room = roomItemsFor('youExtra', kid).map((i) => i.id)
      expect(room).toEqual(['none', 'glasses', 'starClip', 'flower', 'cap', 'sunglasses', 'headphones', 'crown'])
      for (const key of keys) for (const item of itemsFor(key, kid)) expect(roomItemsFor(key, kid)).toContain(item)
    }
  })

  it('cap, sunglasses, headphones and crown unlock at levels 3, 5, 7 and 10', () => {
    const levels = Object.fromEntries(roomItemsFor('youExtra', 'girl').filter((i) => i.level).map((i) => [i.id, i.level]))
    expect(levels).toEqual({ cap: 3, sunglasses: 5, headphones: 7, crown: 10 })
    const cap = ITEMS.youExtra.find((i) => i.id === 'cap')!
    expect(isUnlocked(cap, 2)).toBe(false)
    expect(isUnlocked(cap, 3)).toBe(true)
    expect(isUnlocked(ITEMS.youExtra.find((i) => i.id === 'glasses')!, 1)).toBe(true)
  })

  it('a saved room item is kept and drawn', () => {
    expect(cleanLook({ youExtra: 'crown' })).toEqual({ youExtra: 'crown' })
    expect(lookYouExtras({ youExtra: 'crown' })).toEqual(['crown'])
    expect(lookYouExtras({ youExtra: 'headphones' })).toEqual(['headphones'])
  })

  it('the boy still starts with his everyday pants', () => {
    expect(pickFor({}, 'bottom', 'boy')).toBe('pants')
    expect(itemsFor('bottom', 'boy').map((i) => i.id)).toEqual(['pants', 'shorts', 'cargo'])
  })
})
