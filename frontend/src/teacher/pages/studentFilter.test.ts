import { describe, expect, it } from 'vitest'
import type { Student } from '../data/types'
import { matches } from './studentFilter'

const kid = (over: Partial<Student>) => ({ registered: true, parentForm: false, needsHelp: false, ...over }) as Student

describe('My Students filter pills', () => {
  it('No parent form shows only Students whose form is not marked', () => {
    expect(matches(kid({ parentForm: false }), 'noForm')).toBe(true)
    expect(matches(kid({ parentForm: true }), 'noForm')).toBe(false)
    expect(matches(kid({ parentForm: undefined }), 'noForm')).toBe(true)
  })

  it('the old pills still work', () => {
    expect(matches(kid({ parentForm: true }), 'all')).toBe(true)
    expect(matches(kid({ registered: false }), 'notYet')).toBe(true)
    expect(matches(kid({ registered: false }), 'registered')).toBe(false)
    expect(matches(kid({ needsHelp: true }), 'help')).toBe(true)
  })
})
