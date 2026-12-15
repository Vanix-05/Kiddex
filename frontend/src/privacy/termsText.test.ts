import { describe, expect, it } from 'vitest'
import { PRIVACY_ROWS, TERMS_FULL, TERMS_POINTS } from './termsText'

const all = [
  ...TERMS_POINTS.map((p) => `${p.title} ${p.text}`),
  ...TERMS_FULL.flatMap((s) => [s.heading, ...s.paragraphs]),
  ...PRIVACY_ROWS.map((r) => `${r.lead} ${r.bold} ${r.rest}`),
].join(' ')

describe('Terms and privacy words (step 1b)', () => {
  it('Before you start has the 6 short points', () => {
    expect(TERMS_POINTS).toHaveLength(6)
  })

  it('says the Admin can open the classes', () => {
    expect(TERMS_POINTS.some((p) => /Admin/.test(p.title))).toBe(true)
  })

  it('names Groq as the only AI and never claims Zero Data Retention', () => {
    expect(all).toMatch(/Groq/)
    expect(all).not.toMatch(/Gemini/)
    expect(all).not.toMatch(/zero data retention/i)
  })

  it('the full terms ask for the parent consent form', () => {
    expect(TERMS_FULL.some((s) => s.paragraphs.some((t) => /consent form/i.test(t)))).toBe(true)
  })

  it('the Student note stays short', () => {
    expect(PRIVACY_ROWS.length).toBeGreaterThanOrEqual(4)
    expect(PRIVACY_ROWS.length).toBeLessThanOrEqual(5)
  })
})
