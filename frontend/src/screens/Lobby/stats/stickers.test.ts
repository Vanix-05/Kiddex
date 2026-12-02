import { describe, expect, it } from 'vitest'
import { STICKER_GROUPS, STICKERS } from './stickers'

describe('Stats stickers', () => {
  it('has 15 stickers with no repeats', () => {
    expect(STICKERS).toHaveLength(15)
    expect(new Set(STICKERS.map((s) => s.id)).size).toBe(15)
  })

  it('shows every sticker once, in 5 groups of 3, in page order', () => {
    expect(STICKER_GROUPS).toHaveLength(5)
    expect(STICKER_GROUPS.every((g) => g.ids.length === 3)).toBe(true)
    expect(STICKER_GROUPS.flatMap((g) => g.ids)).toEqual(STICKERS.map((s) => s.id))
  })

  it('gives every sticker a name and a hint', () => {
    expect(STICKERS.every((s) => s.name.trim() && s.hint.trim())).toBe(true)
  })
})
