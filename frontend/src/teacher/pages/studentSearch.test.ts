import { describe, expect, it } from 'vitest'
import { cleanSearch, searchMatches } from './studentSearch'

const ana = { schoolId: '2026-0144', name: 'Ana Peña' }
const noName = { schoolId: '2026-0177', name: undefined }

describe('My Students search', () => {
  it('finds a School ID by any part, dash or not', () => {
    expect(searchMatches(ana, '0144')).toBe(true)
    expect(searchMatches(ana, '2026-01')).toBe(true)
    expect(searchMatches(ana, '0177')).toBe(false)
  })

  it('finds a name by any part, any case, without accents', () => {
    expect(searchMatches(ana, 'ana')).toBe(true)
    expect(searchMatches(ana, 'PENA')).toBe(true)
    expect(searchMatches(ana, ' peña ')).toBe(true)
    expect(searchMatches(ana, 'ben')).toBe(false)
    expect(searchMatches(noName, 'ana')).toBe(false)
  })

  it('shows everyone for an empty box', () => {
    expect(searchMatches(noName, '  ')).toBe(true)
  })

  it('keeps only what can match', () => {
    expect(cleanSearch('Ana!! <b>')).toBe('Ana b')
    expect(cleanSearch('x'.repeat(30))).toHaveLength(20)
  })
})
