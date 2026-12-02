import { describe, expect, it } from 'vitest'
import { photoDate, photoFileName } from './photo'

describe('Snapshot photo names', () => {
  it('names the file by local date and time, so photos sort in order', () => {
    expect(photoFileName(new Date(2026, 11, 2, 17, 3))).toBe('kiddex-my-room-2026-12-02-1703.jpg')
    expect(photoFileName(new Date(2027, 0, 9, 8, 45))).toBe('kiddex-my-room-2027-01-09-0845.jpg')
  })

  it('writes the date under the photo like "Dec 2, 2026"', () => {
    expect(photoDate(new Date(2026, 11, 2, 17, 3))).toBe('Dec 2, 2026')
  })
})
