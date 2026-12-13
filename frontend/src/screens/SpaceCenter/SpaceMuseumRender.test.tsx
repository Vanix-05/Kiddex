import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  if (typeof globalThis.document === 'undefined') {
    Object.defineProperty(globalThis, 'document', {
      value: {
        fonts: { load: () => Promise.resolve([]) },
        addEventListener: () => {},
        removeEventListener: () => {},
        hidden: false,
      },
      configurable: true,
    })
  }
  if (typeof globalThis.window === 'undefined') {
    Object.defineProperty(globalThis, 'window', {
      value: {
        matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
        setTimeout: globalThis.setTimeout,
        clearTimeout: globalThis.clearTimeout,
        addEventListener: () => {},
        removeEventListener: () => {},
        print: () => {},
      },
      configurable: true,
    })
  }
})

import { STATION_BY_ID } from './spaceData'
import { SpaceCenter } from './SpaceCenter'
import { SpaceCutscene } from './SpaceCutscene'
import { ChallengeStation } from './stations/ChallengeStation'
import { EarthMoonStation } from './stations/EarthMoonStation'
import { GravityLabStation } from './stations/GravityLabStation'
import { OriginsStation } from './stations/OriginsStation'
import { PlanetGalleryStation } from './stations/PlanetGalleryStation'
import { StationRewardModal } from './stations/StationRewardModal'
import { SunStation } from './stations/SunStation'

const sampleStudent = {
  id: '2026-0144',
  name: 'Ana',
  avatar: 'girl' as const,
  buddy: 'kitty' as const,
  buddyName: 'Kitty',
  look: {},
  badges: ['space:origins'],
}

describe('Space Center Museum SSR & Component Integrity', () => {
  it('renders SpaceCutscene with Enter Museum Now button when onEnterMuseum is passed', () => {
    const html = renderToStaticMarkup(
      <SpaceCutscene skipPreload onLeave={() => {}} onEnterMuseum={() => {}} />,
    )
    expect(html).toContain('Journey Through Our Solar System')
    expect(html).toContain('Enter Museum Now')
  })

  it('renders SpaceCenter container cleanly in museum mode', () => {
    const html = renderToStaticMarkup(
      <SpaceCenter
        student={sampleStudent}
        initialMode="museum"
        onLeave={() => {}}
      />,
    )
    expect(html).toContain('Space Center')
    expect(html).toContain('1/6')
    expect(html).toContain('History Cutscene')
  })

  it('renders all 6 interactive station exhibits cleanly with Astronaut introductions', () => {
    const noop = () => {}
    const outputs = [
      renderToStaticMarkup(<OriginsStation spec={STATION_BY_ID.origins} alreadyCompleted={false} onFinish={noop} />),
      renderToStaticMarkup(<SunStation spec={STATION_BY_ID.sun} alreadyCompleted={false} onFinish={noop} />),
      renderToStaticMarkup(<PlanetGalleryStation spec={STATION_BY_ID.planets} alreadyCompleted={false} onFinish={noop} />),
      renderToStaticMarkup(<EarthMoonStation spec={STATION_BY_ID['earth-moon']} alreadyCompleted={false} onFinish={noop} />),
      renderToStaticMarkup(<GravityLabStation spec={STATION_BY_ID.gravity} alreadyCompleted={false} onFinish={noop} />),
      renderToStaticMarkup(<ChallengeStation spec={STATION_BY_ID.challenge} alreadyCompleted={false} onFinish={noop} />),
    ]

    expect(outputs[0]).toContain('4.6 Billion Years Ago')
    expect(outputs[1]).toContain('Glowing Star')
    expect(outputs[2]).toContain('1. Mercury')
    expect(outputs[3]).toContain('MOON PHASES ILLUSTRATION')
    expect(outputs[4]).toContain('Air-Free Vacuum Drop Chamber')
    expect(outputs[5]).toContain('Mission Control Final Exam')
  })

  it('renders StationRewardModal with rewards and Space Explorer Certificate for Station 6', () => {
    const html = renderToStaticMarkup(
      <StationRewardModal
        spec={STATION_BY_ID.challenge}
        studentName="Ana"
        buddyName="Kitty"
        attempt={{
          completed: true,
          correctAnswers: 8,
          incorrectAttempts: 1,
          scorePct: 89,
          xpEarned: 100,
          coinsEarned: 60,
        }}
        rewardedNow
        onContinue={() => {}}
      />,
    )
    expect(html).toContain('+60 Coins')
    expect(html).toContain('+100 XP')
    expect(html).toContain('Space Explorer Badge')
    expect(html).toContain('Space Explorer Certificate')
    expect(html).toContain('Ana')
    expect(html).toContain('Kitty')
  })
})
