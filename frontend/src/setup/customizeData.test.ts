import { describe, expect, it } from 'vitest'
import { findBottom, findHair, findShoes, findTop } from '../companions/wardrobe/items'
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
    const old = { youExtra: 'jetpack', buddyExtra: 'cape', hair: 'black' }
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

  it('the buddy gets glasses and the 4 level extras too, at the same levels', () => {
    const room = roomItemsFor('buddyExtra', 'girl')
    expect(room.map((i) => i.id)).toEqual(['none', 'scarf', 'bow', 'flower', 'glasses', 'cap', 'sunglasses', 'headphones', 'crown', 'stethoscope'])
    const levels = Object.fromEntries(room.filter((i) => i.level).map((i) => [i.id, i.level]))
    expect(levels).toEqual({ cap: 3, sunglasses: 5, headphones: 7, crown: 10 })
    expect(bridgeItems('buddyExtra').map((i) => i.id)).toEqual(['none', 'scarf', 'bow', 'flower'])
    expect(lookBuddyExtras({ buddyExtra: 'crown' })).toEqual(['crown'])
    expect(cleanLook({ buddyExtra: 'headphones' })).toEqual({ buddyExtra: 'headphones' })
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

  it('has the 15 new outfits in My Room only, all free but the Raincoat (Lv 4)', () => {
    const room = (key: LookKey, kid: 'girl' | 'boy') => roomItemsFor(key, kid).filter((i) => i.room).map((i) => i.id)
    expect(room('hairStyle', 'girl')).toEqual(['spacebuns', 'sidebraid', 'highpony'])
    expect(room('hairStyle', 'boy')).toEqual(['spiky', 'bowlcut', 'minihawk'])
    expect(room('top', 'boy')).toEqual(['jersey', 'sailor', 'raincoat', 'doctorcoat'])
    expect(room('bottom', 'girl')).toEqual(['joggers', 'boardshorts', 'tutu'])
    expect(room('bottom', 'boy')).toEqual(['joggers', 'boardshorts'])
    expect(room('shoes', 'girl')).toEqual(['tsinelas', 'rainboots', 'bunnyslippers'])
    for (const key of ['hairStyle', 'top', 'bottom', 'shoes'] as const) {
      expect(bridgeItems(key).some((i) => i.room)).toBe(false)
      expect(ITEMS[key].filter((i) => i.room && i.level).map((i) => i.id)).toEqual(key === 'top' ? ['raincoat'] : [])
    }
    expect(ITEMS.top.find((i) => i.id === 'raincoat')!.level).toBe(4)
  })

  it('the doctor coat and the stethoscope unlock only by finishing the Health Center', () => {
    const coat = ITEMS.top.find((i) => i.id === 'doctorcoat')!
    const steth = ITEMS.buddyExtra.find((i) => i.id === 'stethoscope')!
    for (const item of [coat, steth]) {
      expect(item.room).toBe(true)
      expect(item.badge).toBe('health')
      expect(isUnlocked(item, 99)).toBe(false)
      expect(isUnlocked(item, 1, ['health'])).toBe(true)
    }
    expect(steth.accessory).toBe('stethoscope')
    expect(lookBuddyExtras({ buddyExtra: 'stethoscope' })).toEqual(['stethoscope'])
    expect(cleanLook({ top: 'doctorcoat' })).toEqual({ top: 'doctorcoat' })
    // Nothing else is a building item, and the level items still need only their level.
    const others = (Object.keys(ITEMS) as LookKey[]).flatMap((k) => ITEMS[k]).filter((i) => i.badge && i !== coat && i !== steth)
    expect(others).toEqual([])
    expect(isUnlocked(ITEMS.youExtra.find((i) => i.id === 'cap')!, 3, [])).toBe(true)
  })

  it('every new outfit has its traced piece', () => {
    for (const i of ITEMS.hairStyle.filter((i) => i.room)) expect(findHair(i.id)?.front).toBeTruthy()
    for (const i of ITEMS.top.filter((i) => i.room)) expect(findTop(i.id)?.file).toBeTruthy()
    for (const i of ITEMS.bottom.filter((i) => i.room)) expect(findBottom(i.id)?.file).toBeTruthy()
    for (const i of ITEMS.shoes.filter((i) => i.room)) expect(findShoes(i.id)?.file).toBeTruthy()
  })

  it('a saved new outfit is kept and worn', () => {
    const look = { hairStyle: 'spacebuns', top: 'raincoat', bottom: 'tutu', shoes: 'bunnyslippers' }
    expect(cleanLook(look)).toEqual(look)
    expect(pickFor(look, 'top', 'girl')).toBe('raincoat')
    // The tutu is the girl's: the boy gets his default instead.
    expect(pickFor(look, 'bottom', 'boy')).toBe('pants')
  })
})
