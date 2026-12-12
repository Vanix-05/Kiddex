import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  ALL_SPACE_IMAGE_URLS,
  CELESTIAL_ASSETS,
  SPACE_CHARACTERS,
  SPACE_LAYERS,
  SPACE_VIDEO,
} from './spaceAssets'
import {
  CELESTIAL_ORDER,
  MILKY_WAY_ORION_MARKER,
  SPACE_STAGE_H,
  SPACE_STAGE_W,
  SPACE_STORY_STEPS,
} from './spaceStory'
import { OpeningVideoScene } from './scenes/OpeningVideoScene'
import { MilkyWayScene } from './scenes/MilkyWayScene'
import { SolarSystemScene } from './scenes/SolarSystemScene'
import { GuidePair } from './scenes/GuidePair'
import { SpaceCutscene } from './SpaceCutscene'

describe('KIDDEX Space Center interactive paper-cut story', () => {
  it('follows the exact scene sequence and introduces Sun and all 8 planets in exact order', () => {
    expect(SPACE_STORY_STEPS.map((s) => s.id)).toEqual([
      'opening-video',
      'entering-milky-way',
      'discovering-milky-way',
      'finding-solar-system',
      'solar-system-history',
      'planet-sun',
      'planet-mercury',
      'planet-venus',
      'planet-earth',
      'planet-mars',
      'planet-jupiter',
      'planet-saturn',
      'planet-uranus',
      'planet-neptune',
      'complete-solar-system',
    ])

    expect(CELESTIAL_ORDER.map((c) => c.id)).toEqual([
      'sun',
      'mercury',
      'venus',
      'earth',
      'mars',
      'jupiter',
      'saturn',
      'uranus',
      'neptune',
    ])

    for (const body of CELESTIAL_ORDER) {
      expect(body.mapX).toBeGreaterThan(5)
      expect(body.mapX).toBeLessThan(98)
      expect(body.mapY).toBeGreaterThan(20)
      expect(body.mapY).toBeLessThan(80)
      expect(body.narration.length).toBeGreaterThan(20)
      expect(CELESTIAL_ASSETS[body.id]).toBeTruthy()
    }
  })

  it('uses a 16:9 stage and binds every video, background layer, character, and planet asset', () => {
    expect(SPACE_STAGE_W / SPACE_STAGE_H).toBeCloseTo(16 / 9, 4)
    expect(MILKY_WAY_ORION_MARKER.xPct).toBeCloseTo(57.8, 1)
    expect(MILKY_WAY_ORION_MARKER.yPct).toBeCloseTo(60.9, 1)
    expect(SPACE_VIDEO.opening).toBeTruthy()
    expect(SPACE_CHARACTERS.astronaut).toBeTruthy()
    expect(SPACE_CHARACTERS.kitty).toBeTruthy()
    expect(SPACE_LAYERS.foregroundFrame).toBeTruthy()
    expect(SPACE_LAYERS.milkyWay).toBeTruthy()
    expect(SPACE_LAYERS.solarSystem).toBeTruthy()
    expect(new Set(ALL_SPACE_IMAGE_URLS).size).toBe(15)
  })

  it('renders opening title state muted without auto-playing narration before user enables sound', () => {
    const html = renderToStaticMarkup(
      <SpaceCutscene skipPreload onLeave={() => undefined} onNextActivity={() => undefined} />,
    )
    expect(html).toContain('Journey Through Our Solar System')
    expect(html).toContain('Start With Sound')
    expect(html).toContain('Start Subtitles Only')
    expect(html).toContain('Sound Off')
    expect(html).toContain('muted=""')
  })

  it('renders Scene 1 video, continuous guides, Milky Way + Orion portal, and Scene 6 single-planet spotlight cleanly', () => {
    const videoHtml = renderToStaticMarkup(
      <OpeningVideoScene started paused={false} soundEnabled={false} replayToken={0} onEnded={() => undefined} />,
    )
    expect(videoHtml).toContain('<video')
    expect(videoHtml).toContain('muted=""')

    const milkyHtml = renderToStaticMarkup(
      <MilkyWayScene phase="finding-solar-system" paused={false} lessMotion={false} replayToken={0} />,
    )
    expect(milkyHtml).toContain('Orion Arm · Home!')
    expect(milkyHtml).toContain(SPACE_LAYERS.foregroundFrame)

    const guidesHtml = renderToStaticMarkup(
      <GuidePair enterKey="space-guides" speaking paused={false} lessMotion={false} />,
    )
    expect(guidesHtml).toContain(SPACE_CHARACTERS.astronaut)
    expect(guidesHtml).toContain(SPACE_CHARACTERS.kitty)

    const earthSpec = CELESTIAL_ORDER[3]
    const planetHtml = renderToStaticMarkup(
      <SolarSystemScene
        mode={{ kind: 'planet', celestial: earthSpec, index: 3 }}
        paused={false}
        lessMotion={false}
        replayToken={0}
      />,
    )
    expect(planetHtml).toContain('Earth')
    expect(planetHtml).toContain('Our Living Home')
    expect(planetHtml).toContain(CELESTIAL_ASSETS.earth)
    expect(planetHtml).not.toContain(CELESTIAL_ASSETS.saturn)
    expect(planetHtml).not.toContain(CELESTIAL_ASSETS.jupiter)
  })
})
