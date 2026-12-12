import type { CelestialId } from './spaceAssets'

/** Virtual 16:9 stage matching SECOND LAYER.jpeg & SOLAR SYSTEM.jpeg (2720x1530 / 2). */
export const SPACE_STAGE_W = 1360
export const SPACE_STAGE_H = 765

/** Coordinates (% of 16:9 backdrop) of the Orion Arm golden star on SECOND LAYER.jpeg. */
export const MILKY_WAY_ORION_MARKER = {
  xPct: 57.8,
  yPct: 60.9,
} as const

export interface CelestialSpec {
  id: CelestialId
  name: string
  subtitleTag: string
  /** Painted center position (% of SOLAR SYSTEM.jpeg) for camera zoom & highlight ring. */
  mapX: number
  mapY: number
  /** Camera zoom factor when focusing this body in Scene 6. */
  zoom: number
  /** Ambient halo tint in paper-cut storybook palette. */
  glow: string
  /** Narration & subtitle copy (editable for future pre-recorded voiceovers). */
  narration: string
  /** Optional audio file path when recorded narration is added later. */
  audioUrl?: string
  /** Target step hold seconds when muted or if browser TTS isn't speaking. */
  durationSec: number
}

/**
 * Exact Scene 6 order required by the story:
 * Sun -> Mercury -> Venus -> Earth -> Mars -> Jupiter -> Saturn -> Uranus -> Neptune.
 * Coordinates match the exact hanging centers measured in SOLAR SYSTEM.jpeg.
 */
export const CELESTIAL_ORDER: readonly CelestialSpec[] = [
  {
    id: 'sun',
    name: 'The Sun',
    subtitleTag: 'Our Shining Star',
    mapX: 46.62,
    mapY: 51.0,
    zoom: 2.15,
    glow: '#ffe074',
    narration: 'Meet the Sun! It is the star at the center of our Solar System. Its light and heat help make life on Earth possible!',
    durationSec: 7.5,
  },
  {
    id: 'mercury',
    name: 'Mercury',
    subtitleTag: 'Smallest & Closest',
    mapX: 54.15,
    mapY: 40.2,
    zoom: 2.55,
    glow: '#e4d5c1',
    narration: 'This is Mercury, the closest planet to the Sun. It is also the smallest planet in our Solar System!',
    durationSec: 6.8,
  },
  {
    id: 'venus',
    name: 'Venus',
    subtitleTag: 'Hottest Planet',
    mapX: 35.18,
    mapY: 40.0,
    zoom: 2.5,
    glow: '#ffd089',
    narration: 'Next is Venus! It is the hottest planet because its thick atmosphere traps heat.',
    durationSec: 6.2,
  },
  {
    id: 'earth',
    name: 'Earth',
    subtitleTag: 'Our Living Home',
    mapX: 62.65,
    mapY: 56.5,
    zoom: 2.35,
    glow: '#9ad8ff',
    narration: 'Here is Earth, our home! It is the only planet we currently know of that supports life.',
    durationSec: 6.5,
  },
  {
    id: 'mars',
    name: 'Mars',
    subtitleTag: 'The Red Planet',
    mapX: 26.73,
    mapY: 58.2,
    zoom: 2.35,
    glow: '#ff9c7a',
    narration: 'Meet Mars, the Red Planet! Its reddish color comes from iron-rich dust on its surface.',
    durationSec: 6.6,
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    subtitleTag: 'The Giant Planet',
    mapX: 73.35,
    mapY: 47.8,
    zoom: 2.2,
    glow: '#f4c08d',
    narration: 'This giant is Jupiter! It is the largest planet in our Solar System.',
    durationSec: 6.0,
  },
  {
    id: 'saturn',
    name: 'Saturn',
    subtitleTag: 'Ringed Wonder',
    mapX: 13.75,
    mapY: 43.0,
    zoom: 2.15,
    glow: '#e5d4f7',
    narration: 'Look at Saturn! It is famous for its beautiful rings made mostly of ice and rocky material.',
    durationSec: 6.8,
  },
  {
    id: 'uranus',
    name: 'Uranus',
    subtitleTag: 'Sideways Spinner',
    mapX: 85.55,
    mapY: 32.8,
    zoom: 2.35,
    glow: '#9fe5eb',
    narration: 'Next is Uranus. This distant planet rotates on its side, making it very unusual!',
    durationSec: 6.6,
  },
  {
    id: 'neptune',
    name: 'Neptune',
    subtitleTag: 'Windy Blue World',
    mapX: 94.45,
    mapY: 54.5,
    zoom: 2.35,
    glow: '#a5baff',
    narration: 'Finally, meet Neptune! It is the farthest planet from the Sun and has powerful winds.',
    durationSec: 6.8,
  },
] as const

export type StoryStep =
  | {
      id: 'opening-video'
      sceneNumber: 1
      chapter: string
      renderer: 'video'
      narration: string
      durationSec: number
    }
  | {
      id: 'entering-milky-way'
      sceneNumber: 2
      chapter: string
      renderer: 'milky-way'
      narration: string
      audioUrl?: string
      durationSec: number
    }
  | {
      id: 'discovering-milky-way'
      sceneNumber: 3
      chapter: string
      renderer: 'milky-way'
      narration: string
      audioUrl?: string
      durationSec: number
    }
  | {
      id: 'finding-solar-system'
      sceneNumber: 4
      chapter: string
      renderer: 'milky-way'
      narration: string
      audioUrl?: string
      durationSec: number
    }
  | {
      id: 'solar-system-history'
      sceneNumber: 5
      chapter: string
      renderer: 'solar-system'
      narration: string
      audioUrl?: string
      durationSec: number
    }
  | {
      id: `planet-${CelestialId}`
      sceneNumber: 6
      chapter: string
      renderer: 'solar-system'
      celestial: CelestialSpec
      narration: string
      audioUrl?: string
      durationSec: number
    }
  | {
      id: 'complete-solar-system'
      sceneNumber: 7
      chapter: string
      renderer: 'solar-system'
      narration: string
      audioUrl?: string
      durationSec: number
    }

/** Editable storyboard timeline driving synchronized animations, camera moves, and narration. */
export const SPACE_STORY_STEPS: readonly StoryStep[] = [
  {
    id: 'opening-video',
    sceneNumber: 1,
    chapter: 'Scene 1 · Observatory Arrival',
    renderer: 'video',
    narration: 'Look through the observatory telescope at the blinking star in the night sky!',
    durationSec: 10.0,
  },
  {
    id: 'entering-milky-way',
    sceneNumber: 2,
    chapter: 'Scene 2 · Entering the Milky Way',
    renderer: 'milky-way',
    narration:
      "Hello, young explorers! Welcome to our Space Center! Today, we're going on an amazing journey through space. Have you ever wondered where our planet lives in this enormous universe? Let's discover it together!",
    durationSec: 11.5,
  },
  {
    id: 'discovering-milky-way',
    sceneNumber: 3,
    chapter: 'Scene 3 · Discovering the Milky Way',
    renderer: 'milky-way',
    narration:
      'Look around! We are inside a huge galaxy called the Milky Way. It contains billions of stars, gas, and dust, all held together by gravity. Our Sun is just one of those billions of stars!',
    durationSec: 10.5,
  },
  {
    id: 'finding-solar-system',
    sceneNumber: 4,
    chapter: 'Scene 4 · Finding Our Solar System',
    renderer: 'milky-way',
    narration:
      "Somewhere in one of these spiral arms is our home! Our Solar System is located inside the Milky Way, in a region called the Orion Arm. Let's zoom closer and discover the Sun and the planets that travel around it!",
    durationSec: 11.5,
  },
  {
    id: 'solar-system-history',
    sceneNumber: 5,
    chapter: 'Scene 5 · History of Our Solar System',
    renderer: 'solar-system',
    narration:
      'Our Solar System formed about 4.6 billion years ago from a giant cloud of gas and dust. Over a very long time, gravity pulled this material together. The Sun formed at the center, and the remaining material eventually formed the planets!',
    durationSec: 12.0,
  },
  ...CELESTIAL_ORDER.map(
    (celestial, index): StoryStep => ({
      id: `planet-${celestial.id}`,
      sceneNumber: 6,
      chapter: `Scene 6 · ${index + 1} of 9 · ${celestial.name}`,
      renderer: 'solar-system',
      celestial,
      narration: celestial.narration,
      audioUrl: celestial.audioUrl,
      durationSec: celestial.durationSec,
    }),
  ),
  {
    id: 'complete-solar-system',
    sceneNumber: 7,
    chapter: 'Final Scene · Complete Solar System',
    renderer: 'solar-system',
    narration:
      "Wonderful job, explorers! We have traveled from the Milky Way all the way through our Solar System. Remember, every planet is unique, and there's always something new to discover in space!",
    durationSec: 10.5,
  },
] as const
