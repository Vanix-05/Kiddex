import type { CelestialId } from './spaceAssets'

export const SPACE_CENTER_BUILDING = 'space'

export type SpaceStationId = 'origins' | 'sun' | 'planets' | 'earth-moon' | 'gravity' | 'challenge'

export interface SpaceQuizOption {
  id: 'A' | 'B' | 'C'
  label: string
}

export interface SpaceQuizQuestion {
  id: string
  prompt: string
  options: readonly [SpaceQuizOption, SpaceQuizOption, SpaceQuizOption]
  correctId: 'A' | 'B' | 'C'
  correctExplanation: string
  wrongHint: string
  /** Optional planet art highlight for match questions. */
  celestialHint?: CelestialId
}

export interface SpaceRewardSpec {
  coins: number
  xp: number
  badgeKey: `space:${SpaceStationId}`
  badgeName: string
  certificate?: boolean
}

export interface SpaceStationSpec {
  id: SpaceStationId
  order: number
  title: string
  shortTitle: string
  subtitle: string
  learningObjective: string
  astronautIntro: string
  accent: string
  reward: SpaceRewardSpec
}

export const SPACE_STATIONS: readonly SpaceStationSpec[] = [
  {
    id: 'origins',
    order: 1,
    title: 'Solar System Origins',
    shortTitle: 'Origins',
    subtitle: '4.6 Billion Year Timeline',
    learningObjective: 'Understand the basic sequence of Solar System formation approximately 4.6 billion years ago.',
    astronautIntro:
      "Welcome, Space Explorer! Our Solar System began forming billions of years ago from a giant cloud of gas and dust. Let's discover how it happened!",
    accent: '#9b7be8',
    reward: {
      coins: 30,
      xp: 50,
      badgeKey: 'space:origins',
      badgeName: 'Solar System Origins Badge',
    },
  },
  {
    id: 'sun',
    order: 2,
    title: 'Meet the Sun',
    shortTitle: 'The Sun',
    subtitle: 'Our Shining Central Star',
    learningObjective: "Understand the Sun's importance as the star at the center of our Solar System.",
    astronautIntro:
      "Look at that giant glowing star! That's our Sun. It gives Earth the light and energy that help make life possible.",
    accent: '#f4a938',
    reward: {
      coins: 30,
      xp: 50,
      badgeKey: 'space:sun',
      badgeName: 'Sunshine Explorer Badge',
    },
  },
  {
    id: 'planets',
    order: 3,
    title: 'Planet Gallery',
    shortTitle: 'Planets',
    subtitle: 'Eight Worlds in Orbit',
    learningObjective: 'Recognize the eight planets and understand their basic differences and order.',
    astronautIntro: "Welcome to the Planet Gallery! There are eight planets in our Solar System. Let's meet each one!",
    accent: '#59a4e8',
    reward: {
      coins: 40,
      xp: 70,
      badgeKey: 'space:planets',
      badgeName: 'Planet Expert Badge',
    },
  },
  {
    id: 'earth-moon',
    order: 4,
    title: 'Earth and the Moon',
    shortTitle: 'Earth & Moon',
    subtitle: 'Our Planet & Moon Phases',
    learningObjective: "Understand Earth's basic features, the Moon's relationship with Earth, and the Moon's changing appearance.",
    astronautIntro: "Here's our beautiful home, Earth! And look beside it — that's the Moon, our natural satellite.",
    accent: '#4cb994',
    reward: {
      coins: 30,
      xp: 50,
      badgeKey: 'space:earth-moon',
      badgeName: 'Earth Guardian Badge',
    },
  },
  {
    id: 'gravity',
    order: 5,
    title: 'Gravity Lab',
    shortTitle: 'Gravity Lab',
    subtitle: 'Drop Test & Orbits',
    learningObjective: 'Understand gravity as a force of attraction and recognize its role in keeping planets and moons in orbit.',
    astronautIntro:
      "Have you ever wondered why things fall down instead of floating away? That's because of gravity! Let's try an experiment.",
    accent: '#e47a8b',
    reward: {
      coins: 40,
      xp: 60,
      badgeKey: 'space:gravity',
      badgeName: 'Gravity Scientist Badge',
    },
  },
  {
    id: 'challenge',
    order: 6,
    title: 'Space Explorer Challenge',
    shortTitle: 'Challenge',
    subtitle: 'Mission Control Exam',
    learningObjective:
      'Review and demonstrate understanding of Solar System formation, the Sun, planets, Earth and Moon, and gravity.',
    astronautIntro:
      "You've explored the Solar System and learned many amazing things! Now it's time for your final Space Explorer Challenge. Are you ready?",
    accent: '#f28735',
    reward: {
      coins: 60,
      xp: 100,
      badgeKey: 'space:challenge',
      badgeName: 'Space Explorer Badge',
      certificate: true,
    },
  },
] as const

export const STATION_BY_ID: Record<SpaceStationId, SpaceStationSpec> = Object.fromEntries(
  SPACE_STATIONS.map((s) => [s.id, s]),
) as Record<SpaceStationId, SpaceStationSpec>

export function isStationUnlocked(stationId: SpaceStationId, completedIds: readonly SpaceStationId[]): boolean {
  const idx = SPACE_STATIONS.findIndex((s) => s.id === stationId)
  if (idx <= 0) return true
  const prev = SPACE_STATIONS[idx - 1]
  return completedIds.includes(prev.id)
}

export function nextUnlockedStation(completedIds: readonly SpaceStationId[]): SpaceStationId | null {
  for (const s of SPACE_STATIONS) {
    if (!completedIds.includes(s.id)) return s.id
  }
  return null
}

// ---------- Station 1: Solar System Origins ----------

export interface OriginEvent {
  id: string
  step: number
  text: string
  shortHint: string
}

export const ORIGIN_EVENTS: readonly OriginEvent[] = [
  {
    id: 'cloud-collapse',
    step: 1,
    text: 'A giant cloud of gas and dust begins collapsing.',
    shortHint: 'First comes the giant cloud of gas and dust!',
  },
  {
    id: 'spin-disk',
    step: 2,
    text: 'The cloud spins and flattens into a disk.',
    shortHint: 'Next, gravity pulls the cloud so it spins and flattens.',
  },
  {
    id: 'sun-forms',
    step: 3,
    text: 'The Sun forms at the center.',
    shortHint: 'The center grows hot and bright first to make our Sun.',
  },
  {
    id: 'dust-sticks',
    step: 4,
    text: 'Dust and rocky material begin sticking together.',
    shortHint: 'Around the new Sun, tiny dust grains clump into bigger rocks.',
  },
  {
    id: 'planets-form',
    step: 5,
    text: 'Planets gradually form around the Sun.',
    shortHint: 'Finally, those clumps grow into full planets orbiting the Sun!',
  },
]

export const ORIGINS_QUESTIONS: readonly SpaceQuizQuestion[] = [
  {
    id: 'origins-q1',
    prompt: 'What formed at the center of our Solar System?',
    options: [
      { id: 'A', label: 'Earth' },
      { id: 'B', label: 'The Sun' },
      { id: 'C', label: 'Jupiter' },
    ],
    correctId: 'B',
    correctExplanation: 'Right! Most of the collapsing cloud gathered in the middle to form the Sun.',
    wrongHint: 'Think about the bright star sitting in the very middle of our Solar System!',
  },
  {
    id: 'origins-q2',
    prompt: 'What did our Solar System form from?',
    options: [
      { id: 'A', label: 'A giant cloud of gas and dust' },
      { id: 'B', label: 'A giant ocean' },
      { id: 'C', label: 'A group of stars' },
    ],
    correctId: 'A',
    correctExplanation: 'Awesome! Everything in our Solar System started as a huge spinning cloud of gas and dust.',
    wrongHint: 'Look back at Step 1 of the timeline — before the Sun existed, space held a huge cloud!',
  },
  {
    id: 'origins-q3',
    prompt: 'Approximately how old is our Solar System?',
    options: [
      { id: 'A', label: '4.6 million years' },
      { id: 'B', label: '4.6 billion years' },
      { id: 'C', label: '100 billion years' },
    ],
    correctId: 'B',
    correctExplanation: 'You got it! Our Solar System is about 4.6 billion years old.',
    wrongHint: 'Billion is much older than million — remember the number 4.6 with a "b"!',
  },
]

// ---------- Station 2: Meet the Sun ----------

export interface SunHotspot {
  id: string
  label: string
  fact: string
  xPct: number
  yPct: number
}

export const SUN_HOTSPOTS: readonly SunHotspot[] = [
  {
    id: 'star',
    label: 'Glowing Star',
    fact: 'The Sun is a star.',
    xPct: 30,
    yPct: 34,
  },
  {
    id: 'center',
    label: 'Solar System Center',
    fact: 'The Sun is at the center of our Solar System.',
    xPct: 50,
    yPct: 56,
  },
  {
    id: 'light-heat',
    label: 'Warm Rays',
    fact: 'The Sun provides light and heat.',
    xPct: 68,
    yPct: 26,
  },
  {
    id: 'earth-energy',
    label: 'Beam to Earth',
    fact: 'Earth gets energy from sunlight.',
    xPct: 83,
    yPct: 60,
  },
]

export const SUN_QUESTIONS: readonly SpaceQuizQuestion[] = [
  {
    id: 'sun-q1',
    prompt: 'What is the Sun?',
    options: [
      { id: 'A', label: 'A planet' },
      { id: 'B', label: 'A star' },
      { id: 'C', label: 'A moon' },
    ],
    correctId: 'B',
    correctExplanation: 'Yes! Even though it looks huge in our daytime sky, the Sun is actually a star!',
    wrongHint: 'Planets orbit around it and moons orbit planets — the Sun shines with its own starlight!',
  },
  {
    id: 'sun-q2',
    prompt: 'What does the Sun give Earth?',
    options: [
      { id: 'A', label: 'Light and heat' },
      { id: 'B', label: 'Rain and snow' },
      { id: 'C', label: 'Rocks and soil' },
    ],
    correctId: 'A',
    correctExplanation: 'Correct! Sunshine warms our planet and lights up our days so plants and animals can live.',
    wrongHint: 'Step outside on a sunny day — what do your eyes see and your skin feel from the Sun?',
  },
  {
    id: 'sun-q3',
    prompt: 'Which object is at the center of our Solar System?',
    options: [
      { id: 'A', label: 'Earth' },
      { id: 'B', label: 'The Moon' },
      { id: 'C', label: 'The Sun' },
    ],
    correctId: 'C',
    correctExplanation: 'Spot on! All eight planets orbit around the Sun at the center.',
    wrongHint: 'All the planets travel in paths around our big shining star!',
  },
]

// ---------- Station 3: Planet Gallery ----------

export interface PlanetGalleryItem {
  id: Exclude<CelestialId, 'sun'>
  order: number
  name: string
  fact: string
  sizeTag: string
  badgeColor: string
}

export const PLANET_GALLERY_ITEMS: readonly PlanetGalleryItem[] = [
  { id: 'mercury', order: 1, name: 'Mercury', fact: 'The smallest planet and closest to the Sun.', sizeTag: 'Smallest', badgeColor: '#d9c7b2' },
  { id: 'venus', order: 2, name: 'Venus', fact: 'The hottest planet.', sizeTag: 'Cloudy & Hot', badgeColor: '#f7c57c' },
  { id: 'earth', order: 3, name: 'Earth', fact: 'Our home planet, where liquid water and life exist.', sizeTag: 'Our Home', badgeColor: '#8fd2f6' },
  { id: 'mars', order: 4, name: 'Mars', fact: 'Known as the Red Planet.', sizeTag: 'Red Planet', badgeColor: '#f29a7c' },
  { id: 'jupiter', order: 5, name: 'Jupiter', fact: 'The largest planet.', sizeTag: 'Giant #1', badgeColor: '#ecc08d' },
  { id: 'saturn', order: 6, name: 'Saturn', fact: 'Famous for its beautiful rings.', sizeTag: 'Icy Rings', badgeColor: '#ebdcb9' },
  { id: 'uranus', order: 7, name: 'Uranus', fact: 'An ice giant that rotates on its side.', sizeTag: 'Tilted Giant', badgeColor: '#9ce0e6' },
  { id: 'neptune', order: 8, name: 'Neptune', fact: 'A distant, cold, blue planet.', sizeTag: 'Farthest & Blue', badgeColor: '#8baef9' },
]

export const PLANET_MATCH_QUESTIONS: readonly SpaceQuizQuestion[] = [
  {
    id: 'planets-q1',
    prompt: 'Which planet is known as the Red Planet?',
    options: [
      { id: 'A', label: 'Mars' },
      { id: 'B', label: 'Venus' },
      { id: 'C', label: 'Neptune' },
    ],
    correctId: 'A',
    correctExplanation: 'Right! Mars gets its rusty red color from iron dust on its ground.',
    wrongHint: 'Look at the dusty reddish-orange fourth planet in the gallery!',
    celestialHint: 'mars',
  },
  {
    id: 'planets-q2',
    prompt: 'Which is the largest planet?',
    options: [
      { id: 'A', label: 'Earth' },
      { id: 'B', label: 'Jupiter' },
      { id: 'C', label: 'Mercury' },
    ],
    correctId: 'B',
    correctExplanation: 'Yes! Jupiter is a gas giant big enough to fit over a thousand Earths inside.',
    wrongHint: 'Think of the huge striped gas giant with the swirling storm spot!',
    celestialHint: 'jupiter',
  },
  {
    id: 'planets-q3',
    prompt: 'Which planet is famous for its rings?',
    options: [
      { id: 'A', label: 'Saturn' },
      { id: 'B', label: 'Mars' },
      { id: 'C', label: 'Venus' },
    ],
    correctId: 'A',
    correctExplanation: 'Awesome! Saturn is famous for its wide bright rings made of ice and rock.',
    wrongHint: 'Picture the golden planet wearing wide shiny rings around its middle!',
    celestialHint: 'saturn',
  },
  {
    id: 'planets-q4',
    prompt: 'Which planet is our home?',
    options: [
      { id: 'A', label: 'Uranus' },
      { id: 'B', label: 'Earth' },
      { id: 'C', label: 'Mercury' },
    ],
    correctId: 'B',
    correctExplanation: 'That is us! Earth has liquid water, fresh air, and living things.',
    wrongHint: 'Look for the blue-and-green planet with white clouds where you live!',
    celestialHint: 'earth',
  },
  {
    id: 'planets-q5',
    prompt: 'Which planet is closest to the Sun?',
    options: [
      { id: 'A', label: 'Mercury' },
      { id: 'B', label: 'Jupiter' },
      { id: 'C', label: 'Neptune' },
    ],
    correctId: 'A',
    correctExplanation: 'Nicely done! Tiny Mercury sits in the very first orbit closest to the Sun.',
    wrongHint: 'Remember planet #1 right next to the Sun in the lineup!',
    celestialHint: 'mercury',
  },
]

// ---------- Station 4: Earth and the Moon ----------

export interface EarthMoonDiscovery {
  id: string
  target: 'earth' | 'moon'
  label: string
  fact: string
}

export const EARTH_MOON_DISCOVERIES: readonly EarthMoonDiscovery[] = [
  { id: 'home', target: 'earth', label: 'Our Living Planet', fact: 'Earth is the planet where we live.' },
  { id: 'surface', target: 'earth', label: 'Land, Water & Air', fact: 'Earth has land, water, and an atmosphere.' },
  { id: 'orbit', target: 'moon', label: 'Orbiting Neighbor', fact: 'The Moon orbits Earth.' },
  { id: 'reflect', target: 'moon', label: 'Mirror in the Sky', fact: 'The Moon reflects sunlight.' },
  { id: 'phases', target: 'moon', label: 'Changing Shapes', fact: 'The Moon appears to change shape during its phases.' },
]

export interface MoonPhaseSpec {
  id: 'new' | 'crescent' | 'half' | 'full'
  name: string
  description: string
}

export const MOON_PHASES: readonly MoonPhaseSpec[] = [
  { id: 'new', name: 'New Moon', description: 'The sunlit side faces away from Earth, so the Moon looks dark.' },
  { id: 'crescent', name: 'Crescent Moon', description: 'We see a thin bright curved slice of sunlight on the Moon.' },
  { id: 'half', name: 'Half Moon', description: 'Half of the Moon facing Earth is lit up by the Sun.' },
  { id: 'full', name: 'Full Moon', description: 'Sunlight shines across the whole round side of the Moon facing Earth!' },
]

export const EARTH_MOON_QUESTIONS: readonly SpaceQuizQuestion[] = [
  {
    id: 'em-q1',
    prompt: "What is Earth's natural satellite?",
    options: [
      { id: 'A', label: 'The Sun' },
      { id: 'B', label: 'The Moon' },
      { id: 'C', label: 'Mars' },
    ],
    correctId: 'B',
    correctExplanation: 'Right! A natural satellite orbits a planet, and the Moon orbits Earth.',
    wrongHint: 'Look up in the night sky at Earth’s bright neighbor that circles around us!',
  },
  {
    id: 'em-q2',
    prompt: "What covers most of Earth's surface?",
    options: [
      { id: 'A', label: 'Water' },
      { id: 'B', label: 'Sand' },
      { id: 'C', label: 'Ice' },
    ],
    correctId: 'A',
    correctExplanation: 'Yes! Huge blue oceans cover most of Earth, which is why it looks so blue from space.',
    wrongHint: 'Look at the color covering most of Earth — big blue oceans!',
  },
  {
    id: 'em-q3',
    prompt: 'Does the Moon make its own light?',
    options: [
      { id: 'A', label: 'Yes' },
      { id: 'B', label: 'No, it reflects sunlight' },
      { id: 'C', label: 'Only at night' },
    ],
    correctId: 'B',
    correctExplanation: 'Correct! The Moon shines like a mirror because sunlight bounces off its surface.',
    wrongHint: 'Unlike the Sun, the Moon is rocky — where does its brightness come from?',
  },
  {
    id: 'em-q4',
    prompt: 'What does the Moon orbit?',
    options: [
      { id: 'A', label: 'Jupiter' },
      { id: 'B', label: 'The Sun only' },
      { id: 'C', label: 'Earth' },
    ],
    correctId: 'C',
    correctExplanation: 'Great answer! The Moon travels around Earth about once every month.',
    wrongHint: 'The Moon stays close to our home planet as it goes around in a loop!',
  },
]

// ---------- Station 5: Gravity Lab ----------

export interface GravityTestObject {
  id: 'apple' | 'meteor' | 'feather' | 'helmet'
  name: string
  massLabel: string
  color: string
}

export const GRAVITY_OBJECTS: readonly GravityTestObject[] = [
  { id: 'meteor', name: 'Heavy Space Rock', massLabel: 'Heavy', color: '#8f9cb6' },
  { id: 'apple', name: 'Red Ball', massLabel: 'Medium', color: '#ef766f' },
  { id: 'helmet', name: 'Space Helmet', massLabel: 'Medium-Heavy', color: '#f4c76b' },
  { id: 'feather', name: 'Paper Star Feather', massLabel: 'Very Light', color: '#86d2c2' },
]

export const GRAVITY_DEMO_SCENES = [
  {
    id: 'fall',
    title: 'Falling Ball',
    caption: 'Gravity pulls every object down toward Earth. Without air getting in the way, heavy and light objects land together!',
  },
  {
    id: 'float',
    title: 'Floating Astronaut',
    caption: 'Astronauts still feel gravity in orbit! They and their ship are both falling sideways around Earth together, so they float.',
  },
  {
    id: 'orbit',
    title: 'Moon in Orbit',
    caption: "Gravity acts like an invisible cosmic rope, keeping the Moon curving smoothly around Earth instead of flying away.",
  },
] as const

export const GRAVITY_QUESTIONS: readonly SpaceQuizQuestion[] = [
  {
    id: 'grav-q1',
    prompt: 'What force pulls objects toward Earth?',
    options: [
      { id: 'A', label: 'Gravity' },
      { id: 'B', label: 'Wind' },
      { id: 'C', label: 'Sound' },
    ],
    correctId: 'A',
    correctExplanation: 'Yes! Gravity pulls apples, balls, and our feet safely down toward the ground.',
    wrongHint: 'It is the invisible pulling force we just tested in the drop tube!',
  },
  {
    id: 'grav-q2',
    prompt: 'Why do astronauts appear to float in orbit?',
    options: [
      { id: 'A', label: 'There is no gravity anywhere in space.' },
      { id: 'B', label: 'They and their spacecraft are continuously falling around Earth.' },
      { id: 'C', label: 'They are lighter than air.' },
    ],
    correctId: 'B',
    correctExplanation: 'Brilliant! Both the astronaut and spaceship fall around Earth together at the same rate, creating free-fall floating.',
    wrongHint: 'Remember the Floating Astronaut demo — gravity still pulls on orbiters while they circle Earth!',
  },
  {
    id: 'grav-q3',
    prompt: 'What keeps the Moon in orbit around Earth?',
    options: [
      { id: 'A', label: 'Gravity' },
      { id: 'B', label: 'Sunlight' },
      { id: 'C', label: 'Wind' },
    ],
    correctId: 'A',
    correctExplanation: 'Right! Earth’s gravity holds the Moon smoothly in its circular path around us.',
    wrongHint: 'It is the same pulling force that keeps planets orbiting the Sun and objects falling down!',
  },
]

// ---------- Station 6: Space Explorer Challenge ----------

export const CHALLENGE_QUESTIONS: readonly SpaceQuizQuestion[] = [
  {
    id: 'chal-q1',
    prompt: 'What formed at the center of our Solar System?',
    options: [
      { id: 'A', label: 'Earth' },
      { id: 'B', label: 'The Sun' },
      { id: 'C', label: 'Saturn' },
    ],
    correctId: 'B',
    correctExplanation: 'Awesome start! The Sun formed at the center of our spinning Solar System.',
    wrongHint: 'Which bright star sits right in the middle of all the orbits?',
  },
  {
    id: 'chal-q2',
    prompt: 'What is the Sun?',
    options: [
      { id: 'A', label: 'A star' },
      { id: 'B', label: 'A planet' },
      { id: 'C', label: 'A moon' },
    ],
    correctId: 'A',
    correctExplanation: 'You got it! The Sun is a shining star.',
    wrongHint: 'Remember Meet the Sun — it makes its own light and heat, unlike planets or moons!',
  },
  {
    id: 'chal-q3',
    prompt: 'Which planet is the largest?',
    options: [
      { id: 'A', label: 'Mars' },
      { id: 'B', label: 'Jupiter' },
      { id: 'C', label: 'Mercury' },
    ],
    correctId: 'B',
    correctExplanation: 'Yes! Jupiter is the biggest planet in our Solar System.',
    wrongHint: 'Think of the giant striped gas world from the Planet Gallery!',
  },
  {
    id: 'chal-q4',
    prompt: 'Which planet is known as the Red Planet?',
    options: [
      { id: 'A', label: 'Venus' },
      { id: 'B', label: 'Earth' },
      { id: 'C', label: 'Mars' },
    ],
    correctId: 'C',
    correctExplanation: 'Correct! Rusty red dust covers the surface of Mars.',
    wrongHint: 'Its rusty reddish color gives this fourth planet its nickname!',
  },
  {
    id: 'chal-q5',
    prompt: "What is Earth's natural satellite?",
    options: [
      { id: 'A', label: 'The Moon' },
      { id: 'B', label: 'The Sun' },
      { id: 'C', label: 'Neptune' },
    ],
    correctId: 'A',
    correctExplanation: 'Spot on! The Moon orbits Earth as our natural satellite.',
    wrongHint: 'Look at the bright rocky companion that orbits around Earth!',
  },
  {
    id: 'chal-q6',
    prompt: 'What force pulls objects toward Earth?',
    options: [
      { id: 'A', label: 'Gravity' },
      { id: 'B', label: 'Light' },
      { id: 'C', label: 'Sound' },
    ],
    correctId: 'A',
    correctExplanation: 'Yes! Gravity pulls things down and keeps moons and planets in orbit.',
    wrongHint: 'Think back to the Gravity Lab drop test!',
  },
  {
    id: 'chal-q7',
    prompt: 'Approximately how old is our Solar System?',
    options: [
      { id: 'A', label: '4.6 billion years' },
      { id: 'B', label: '500 years' },
      { id: 'C', label: '10 million years' },
    ],
    correctId: 'A',
    correctExplanation: 'Incredible memory! Our Solar System formed roughly 4.6 billion years ago.',
    wrongHint: 'Billions of years ago — look for 4.6 with a "b"!',
  },
  {
    id: 'chal-q8',
    prompt: 'Which planet has famous rings?',
    options: [
      { id: 'A', label: 'Earth' },
      { id: 'B', label: 'Saturn' },
      { id: 'C', label: 'Mercury' },
    ],
    correctId: 'B',
    correctExplanation: 'Mission complete! Saturn shines with its iconic rings of ice and rock!',
    wrongHint: 'Picture the ringed golden world in the outer Solar System!',
  },
]
