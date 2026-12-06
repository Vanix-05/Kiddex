/**
 * Data and shared walkable path network for the 16:9 KIDDEX Rene Island map.
 * Every x/y here is traced from the painted picture assets/island/rene-island.webp
 * (1376x768, stretched to the 1600x900 stage). If the picture changes, re-trace these.
 * All coordinates live in a 1600x900 logical widescreen stage so the PixiJS
 * renderer, sandy paths, glowing route dots, companion walker, and React labels
 * share the exact same coordinate space.
 */

export type IslandZoneGroup =
  | 'core'
  | 'west-upper-left'
  | 'central-village'
  | 'upper-right-science'
  | 'lower-right-waterfront'

export type IslandLandmarkId =
  | 'wildlifePark'
  | 'trackField'
  | 'constructionSite'
  | 'healthCenter'
  | 'barangayCenter'
  | 'library'
  | 'activityCenter'
  | 'palengke'
  | 'heritageVillage'
  | 'scienceLab'
  | 'weatherStation'
  | 'spaceCenter'
  | 'farmFishpond'
  | 'marineCenter'
  | 'classroom'
  | 'lighthouse'
  | 'campfire'
  | 'trophyHall'
  | 'pier'

export type IslandIconName =
  | 'palm'
  | 'leaf'
  | 'runner'
  | 'helmet'
  | 'cross'
  | 'civic'
  | 'book'
  | 'music'
  | 'basket'
  | 'hut'
  | 'flask'
  | 'weather'
  | 'planet'
  | 'sprout'
  | 'fish'
  | 'school'
  | 'lighthouse'
  | 'flame'
  | 'trophy'
  | 'sailboat'

export interface IslandPt {
  readonly x: number
  readonly y: number
}

export interface IslandLandmark {
  id: IslandLandmarkId
  label: string
  icon: IslandIconName
  group: IslandZoneGroup
  /** Logical 1600x900 center of the landmark art. */
  x: number
  y: number
  /** Walkable entrance/doorstep on the 1600x900 stage where routes begin and end. */
  entrance: IslandPt
  /** Logical 1600x900 anchor of the rounded cream label pill. */
  labelX: number
  labelY: number
  /** Visual radius for click hit-testing in logical units. */
  hitRadius: number
  /** Short learning focus shown when the Student arrives at the landmark. */
  focusTitle: string
  topics: readonly string[]
  /** True when the destination does not have a dedicated interior/activity screen yet. */
  comingSoon: boolean
  /** building: a playable island building (free practice), opened with onBuilding. */
  actionKind: 'classroom' | 'games' | 'myRoom' | 'explore' | 'building'
  actionLabel: string
}

export const ISLAND_W = 1600
export const ISLAND_H = 900


/** Tunable walking speed in logical 1600x900 world units per second (~2s for Classroom -> Library). */
export const ISLAND_WALK_SPEED = 290

export const ISLAND_LANDMARKS: readonly IslandLandmark[] = [
  // ---- WEST AND UPPER LEFT ----
  {
    id: 'wildlifePark',
    label: 'Wildlife Park',
    icon: 'leaf',
    group: 'west-upper-left',
    x: 200,
    y: 300,
    entrance: { x: 197, y: 358 },
    labelX: 195,
    labelY: 190,
    hitRadius: 95,
    focusTitle: 'Nature & Life Science',
    topics: ['Habitats', 'Life cycles', 'Adaptations', 'Ecosystems', 'Biodiversity', 'Conservation'],
    comingSoon: true,
    actionKind: 'games',
    actionLabel: 'Practice in All Games',
  },
  {
    id: 'trackField',
    label: 'Track & Field',
    icon: 'runner',
    group: 'west-upper-left',
    x: 415,
    y: 240,
    entrance: { x: 410, y: 300 },
    labelX: 410,
    labelY: 186,
    hitRadius: 80,
    focusTitle: 'Physical Education & Wellness',
    topics: ['Exercise', 'Sports', 'Teamwork', 'Safety', 'Healthy habits'],
    comingSoon: true,
    actionKind: 'games',
    actionLabel: 'Practice in All Games',
  },
  {
    id: 'constructionSite',
    label: 'Construction Site',
    icon: 'helmet',
    group: 'west-upper-left',
    x: 670,
    y: 215,
    entrance: { x: 668, y: 262 },
    labelX: 665,
    labelY: 152,
    hitRadius: 75,
    focusTitle: 'Geometry & Measurement',
    topics: ['Shapes', 'Patterns', 'Measurement', 'Perimeter', 'Area', 'Problem-solving'],
    comingSoon: true,
    actionKind: 'games',
    actionLabel: 'Practice in All Games',
  },

  // ---- CENTRAL VILLAGE ----
  {
    id: 'healthCenter',
    label: 'Health Center',
    icon: 'cross',
    group: 'central-village',
    x: 523,
    y: 370,
    entrance: { x: 482, y: 342 },
    labelX: 523,
    labelY: 300,
    hitRadius: 60,
    focusTitle: 'Health & Body Care',
    topics: ['The body', 'Hygiene', 'Nutrition', 'Disease prevention', 'Safety'],
    comingSoon: false,
    actionKind: 'building',
    actionLabel: 'Go inside',
  },
  {
    id: 'barangayCenter',
    label: 'Barangay Center',
    icon: 'civic',
    group: 'central-village',
    x: 653,
    y: 463,
    entrance: { x: 653, y: 522 },
    labelX: 653,
    labelY: 388,
    hitRadius: 70,
    focusTitle: 'Community & Citizenship',
    topics: ['Community', 'Government', 'Rules', 'Rights', 'Responsibilities', 'Helping others'],
    comingSoon: true,
    actionKind: 'games',
    actionLabel: 'Practice in All Games',
  },
  {
    id: 'library',
    label: 'Library',
    icon: 'book',
    group: 'central-village',
    x: 400,
    y: 482,
    entrance: { x: 440, y: 524 },
    labelX: 400,
    labelY: 418,
    hitRadius: 65,
    focusTitle: 'Library & Language Corner',
    topics: ['Filipino & English reading', 'Comprehension', 'Vocabulary', 'Grammar', 'Speaking & listening', 'Writing'],
    comingSoon: true,
    actionKind: 'games',
    actionLabel: 'Practice in All Games',
  },
  {
    id: 'activityCenter',
    label: 'Activity Center',
    icon: 'music',
    group: 'central-village',
    x: 653,
    y: 635,
    entrance: { x: 653, y: 680 },
    labelX: 653,
    labelY: 560,
    hitRadius: 70,
    focusTitle: 'Arts, Music & Expression',
    topics: ['Art', 'Music', 'Dance', 'Creativity', 'Collaboration'],
    comingSoon: true,
    actionKind: 'games',
    actionLabel: 'Practice in All Games',
  },
  {
    id: 'palengke',
    label: 'Palengke',
    icon: 'basket',
    group: 'central-village',
    x: 920,
    y: 525,
    entrance: { x: 913, y: 571 },
    labelX: 968,
    labelY: 470,
    hitRadius: 75,
    focusTitle: 'Market Math & Food Smarts',
    topics: ['Nutritious food', 'Food groups', 'Money', 'Budgeting', 'Fractions', 'Measurement', 'Buying & selling'],
    comingSoon: true,
    actionKind: 'games',
    actionLabel: 'Practice in All Games',
  },
  {
    id: 'heritageVillage',
    label: 'Heritage Village',
    icon: 'hut',
    group: 'central-village',
    x: 1147,
    y: 465,
    entrance: { x: 1127, y: 547 },
    labelX: 1147,
    labelY: 400,
    hitRadius: 75,
    focusTitle: 'Philippine History & Culture',
    topics: ['Philippine history', 'Heroes', 'Culture', 'Traditions', 'Regions'],
    comingSoon: true,
    actionKind: 'games',
    actionLabel: 'Practice in All Games',
  },

  // ---- UPPER-RIGHT SCIENCE RIDGE ----
  {
    id: 'scienceLab',
    label: 'Science Lab',
    icon: 'flask',
    group: 'upper-right-science',
    x: 927,
    y: 175,
    entrance: { x: 893, y: 226 },
    labelX: 905,
    labelY: 118,
    hitRadius: 60,
    focusTitle: 'Physical Science & Experiments',
    topics: ['Matter', 'Forces & motion', 'Energy', 'Light & sound', 'Simple machines', 'Experiments'],
    comingSoon: true,
    actionKind: 'games',
    actionLabel: 'Practice in All Games',
  },
  {
    id: 'weatherStation',
    label: 'Weather Station',
    icon: 'weather',
    group: 'upper-right-science',
    x: 1103,
    y: 205,
    entrance: { x: 1095, y: 262 },
    labelX: 1150,
    labelY: 98,
    hitRadius: 65,
    focusTitle: 'Weather & Climate Watch',
    topics: ['Weather', 'Climate', 'Instruments', 'Water cycle', 'Typhoon preparedness'],
    comingSoon: true,
    actionKind: 'games',
    actionLabel: 'Practice in All Games',
  },
  {
    id: 'spaceCenter',
    label: 'Space Center',
    icon: 'planet',
    group: 'upper-right-science',
    x: 1327,
    y: 245,
    entrance: { x: 1313, y: 291 },
    labelX: 1327,
    labelY: 168,
    hitRadius: 60,
    focusTitle: 'Astronomy & Sky Observation',
    topics: ['Sun', 'Moon', 'Earth', 'Planets', 'Sky observation'],
    comingSoon: true,
    actionKind: 'games',
    actionLabel: 'Practice in All Games',
  },

  // ---- LOWER-RIGHT WATERFRONT ----
  {
    id: 'farmFishpond',
    label: 'Farm & Fishpond',
    icon: 'sprout',
    group: 'lower-right-waterfront',
    x: 960,
    y: 715,
    entrance: { x: 927, y: 603 },
    labelX: 1000,
    labelY: 618,
    hitRadius: 100,
    focusTitle: 'Agriculture, Nutrition & Care',
    topics: ['Plant needs', 'Fruits & vegetables', 'Farm animals', 'Eggs, milk & fish', 'Go/Grow/Glow foods', 'Environmental care'],
    comingSoon: true,
    actionKind: 'games',
    actionLabel: 'Practice in All Games',
  },
  {
    id: 'marineCenter',
    label: 'Marine Center',
    icon: 'fish',
    group: 'lower-right-waterfront',
    x: 1275,
    y: 632,
    entrance: { x: 1180, y: 645 },
    labelX: 1300,
    labelY: 548,
    hitRadius: 80,
    focusTitle: 'Water & Aquatic Life',
    topics: ['Bodies of water', 'Water cycle', 'Aquatic habitats', 'Food chains', 'Water conservation'],
    comingSoon: true,
    actionKind: 'games',
    actionLabel: 'Practice in All Games',
  },

  // ---- ORIGINAL CORE LANDMARKS ----
  {
    id: 'classroom',
    label: 'Classroom',
    icon: 'school',
    group: 'core',
    x: 900,
    y: 335,
    entrance: { x: 840, y: 415 },
    labelX: 905,
    labelY: 236,
    hitRadius: 100,
    focusTitle: 'Your Section Classroom',
    topics: ['Ollie & Today’s Mission', 'Classmates', 'Prize Wheel', 'Class Garden'],
    comingSoon: false,
    actionKind: 'classroom',
    actionLabel: 'Enter Classroom',
  },
  {
    id: 'lighthouse',
    label: 'Lighthouse',
    icon: 'lighthouse',
    group: 'core',
    x: 1378,
    y: 440,
    entrance: { x: 1330, y: 482 },
    labelX: 1378,
    labelY: 318,
    hitRadius: 65,
    focusTitle: 'Rene Island Lookout',
    topics: ['Island beacon', 'Shoreline view', 'Coastal safety'],
    comingSoon: true,
    actionKind: 'explore',
    actionLabel: 'Keep Exploring',
  },
  {
    id: 'campfire',
    label: 'Campfire',
    icon: 'flame',
    group: 'core',
    x: 213,
    y: 545,
    entrance: { x: 307, y: 560 },
    labelX: 205,
    labelY: 462,
    hitRadius: 75,
    focusTitle: 'Campfire Hangout',
    topics: ['Stories with classmates', 'Cozy island break'],
    comingSoon: true,
    actionKind: 'explore',
    actionLabel: 'Keep Exploring',
  },
  {
    id: 'trophyHall',
    label: 'Trophy Hall',
    icon: 'trophy',
    group: 'core',
    x: 413,
    y: 665,
    entrance: { x: 300, y: 622 },
    labelX: 425,
    labelY: 538,
    hitRadius: 85,
    focusTitle: 'Badges, Streaks & Progress',
    topics: ['Stars & XP', 'Locker & Dress Up', 'Achievements'],
    comingSoon: false,
    actionKind: 'myRoom',
    actionLabel: 'Open Locker',
  },
  {
    id: 'pier',
    label: 'Pier',
    icon: 'sailboat',
    group: 'core',
    x: 1300,
    y: 790,
    entrance: { x: 1235, y: 755 },
    labelX: 1290,
    labelY: 728,
    hitRadius: 60,
    focusTitle: 'Harbor & Sailboat',
    topics: ['Welcome dock to Rene Island', 'Ocean breeze'],
    comingSoon: true,
    actionKind: 'explore',
    actionLabel: 'Keep Exploring',
  },
] as const

export const LANDMARK_BY_ID: Record<IslandLandmarkId, IslandLandmark> = Object.fromEntries(
  ISLAND_LANDMARKS.map((item) => [item.id, item]),
) as Record<IslandLandmarkId, IslandLandmark>

export const entranceNodeId = (id: IslandLandmarkId) => `e:${id}` as const

/**
 * Shared graph of walkable sandy path nodes:
 * - `e:<landmarkId>`: actual entrance/doorstep of each landmark
 * - every other id: a bend or junction on a sandy path, traced from assets/island/rene-island.webp
 */
export const ISLAND_NODES: Record<string, IslandPt> = {
  // Entrances (mirroring ISLAND_LANDMARKS.entrance)
  ...Object.fromEntries(ISLAND_LANDMARKS.map((lm) => [entranceNodeId(lm.id), lm.entrance])),

  // West & Upper-Left path junctions/bends
  w_arch: { x: 220, y: 380 },
  w_bend: { x: 113, y: 416 },
  w_coast: { x: 83, y: 457 },
  c_west: { x: 127, y: 547 },
  h_1: { x: 307, y: 376 },
  h_2: { x: 373, y: 367 },
  h_3: { x: 440, y: 349 },
  c_east: { x: 320, y: 587 },
  t_bend: { x: 349, y: 583 },
  l_mid: { x: 400, y: 540 },
  l_path: { x: 440, y: 527 },
  m_west: { x: 507, y: 527 },
  m_vert: { x: 504, y: 460 },
  m_top: { x: 507, y: 427 },
  m_a: { x: 549, y: 411 },
  m_b: { x: 613, y: 397 },
  m_c: { x: 627, y: 353 },
  m_d: { x: 647, y: 309 },
  n_1: { x: 667, y: 287 },
  n_2: { x: 720, y: 283 },
  n_3: { x: 780, y: 277 },
  sci_path: { x: 853, y: 243 },
  n_4: { x: 940, y: 271 },
  n_5: { x: 1013, y: 280 },
  n_6: { x: 1073, y: 291 },
  n_7: { x: 1160, y: 320 },
  n_8: { x: 1247, y: 336 },
  e_1: { x: 1287, y: 373 },
  e_2: { x: 1300, y: 405 },
  e_3: { x: 1293, y: 453 },
  e_4: { x: 1260, y: 504 },
  e_5: { x: 1127, y: 547 },
  hv_1: { x: 920, y: 456 },
  hv_2: { x: 1027, y: 447 },
  hv_3: { x: 1060, y: 420 },
  hv_4: { x: 1147, y: 400 },
  hv_5: { x: 1253, y: 397 },
  hv_6: { x: 1053, y: 507 },
  cl: { x: 833, y: 427 },
  p_1: { x: 800, y: 460 },
  p_2: { x: 780, y: 513 },
  p_3: { x: 800, y: 547 },
  p_4: { x: 993, y: 571 },
  p_5: { x: 1083, y: 547 },
  mid_1: { x: 540, y: 560 },
  mid_2: { x: 587, y: 547 },
  mid_3: { x: 720, y: 531 },
  a_1: { x: 527, y: 613 },
  a_2: { x: 547, y: 667 },
  a_3: { x: 593, y: 683 },
  a_4: { x: 733, y: 667 },
  a_5: { x: 767, y: 640 },
  a_6: { x: 827, y: 620 },
  f_1: { x: 693, y: 693 },
  f_2: { x: 680, y: 720 },
  f_3: { x: 693, y: 750 },
  f_4: { x: 820, y: 787 },
  mr_1: { x: 1107, y: 600 },
  mr_2: { x: 1127, y: 616 },
  pr_1: { x: 1200, y: 712 },
}

export type IslandEdge = readonly [string, string]

/**
 * Bidirectional walkable segments along the sandy paths and short entrance connectors.
 * Both the rendered paths and the Dijkstra router use this exact edge list.
 */
export const ISLAND_EDGES: readonly IslandEdge[] = [
  ['e:wildlifePark', 'w_arch'],
  ['w_arch', 'w_bend'], ['w_bend', 'w_coast'], ['w_coast', 'c_west'], ['c_west', 'e:campfire'],
  ['w_arch', 'h_1'], ['h_1', 'h_2'], ['h_2', 'h_3'], ['h_3', 'e:healthCenter'],
  ['h_2', 'e:trackField'],
  ['e:campfire', 'c_east'], ['c_east', 'e:trophyHall'], ['c_east', 't_bend'], ['t_bend', 'l_mid'], ['l_mid', 'l_path'],
  ['l_path', 'e:library'], ['l_path', 'm_west'],
  ['m_west', 'm_vert'], ['m_vert', 'm_top'], ['m_top', 'm_a'], ['m_a', 'm_b'], ['m_b', 'm_c'], ['m_c', 'm_d'], ['m_d', 'n_1'],
  ['h_3', 'm_top'],
  ['n_1', 'e:constructionSite'], ['n_1', 'n_2'], ['n_2', 'n_3'], ['n_3', 'sci_path'], ['sci_path', 'e:scienceLab'],
  ['n_3', 'n_4'], ['n_4', 'n_5'], ['n_5', 'n_6'], ['n_6', 'e:weatherStation'], ['n_6', 'n_7'], ['n_7', 'n_8'], ['n_8', 'e:spaceCenter'],
  ['n_8', 'e_1'], ['e_1', 'e_2'], ['e_2', 'e_3'], ['e_3', 'e:lighthouse'], ['e_3', 'e_4'], ['e_4', 'e_5'],
  ['e_2', 'hv_5'], ['hv_5', 'hv_4'], ['hv_4', 'hv_3'], ['hv_3', 'hv_2'], ['hv_2', 'hv_1'], ['hv_1', 'cl'],
  ['hv_2', 'hv_6'], ['hv_6', 'p_5'], ['e:heritageVillage', 'e_5'], ['e_5', 'p_5'],
  ['e:classroom', 'cl'], ['cl', 'p_1'], ['p_1', 'p_2'], ['p_2', 'p_3'], ['p_3', 'e:palengke'], ['e:palengke', 'p_4'], ['p_4', 'p_5'],
  ['m_west', 'mid_1'], ['mid_1', 'mid_2'], ['mid_2', 'e:barangayCenter'], ['e:barangayCenter', 'mid_3'], ['mid_3', 'p_2'],
  ['mid_1', 'a_1'], ['a_1', 'a_2'], ['a_2', 'a_3'], ['a_3', 'e:activityCenter'], ['e:activityCenter', 'a_4'], ['a_4', 'a_5'], ['a_5', 'a_6'], ['a_6', 'e:farmFishpond'],
  ['a_3', 'f_1'], ['f_1', 'f_2'], ['f_2', 'f_3'], ['f_3', 'f_4'],
  ['e_5', 'mr_1'], ['mr_1', 'mr_2'], ['mr_2', 'e:marineCenter'], ['e:marineCenter', 'pr_1'], ['pr_1', 'e:pier'],
]

const ADJACENCY: Map<string, readonly { to: string; dist: number }[]> = (() => {
  const map = new Map<string, { to: string; dist: number }[]>()
  for (const id of Object.keys(ISLAND_NODES)) map.set(id, [])
  for (const [a, b] of ISLAND_EDGES) {
    const pa = ISLAND_NODES[a]
    const pb = ISLAND_NODES[b]
    if (!pa || !pb) continue
    const dist = Math.hypot(pb.x - pa.x, pb.y - pa.y)
    map.get(a)?.push({ to: b, dist })
    map.get(b)?.push({ to: a, dist })
  }
  return map
})()

export interface RoutedLeg {
  points: IslandPt[]
  /** Edge endpoints for each segment `i -> i+1` (`null` if segment is a virtual midpoint bridge). */
  segments: readonly (readonly [string, string] | null)[]
  totalLength: number
}

/**
 * Shortest walkable path along `ISLAND_EDGES` from either a known node ID or an
 * in-progress edge (`currentEdge = [u, v]`) at position `fromPos` to `targetId`.
 * Returns `null` if no valid path exists (never shortcuts across grass/buildings/water).
 */
export function findIslandRoute(params: {
  fromPos: IslandPt
  fromNode?: string | null
  currentEdge?: readonly [string, string] | null
  toLandmark: IslandLandmarkId
}): RoutedLeg | null {
  const targetNode = entranceNodeId(params.toLandmark)
  const targetPt = ISLAND_NODES[targetNode]
  if (!targetPt) return null

  const VIRTUAL_START = '__start__'
  const dist = new Map<string, number>()
  const prev = new Map<string, string>()
  const unvisited = new Set<string>(Object.keys(ISLAND_NODES))

  const startEdges: { to: string; dist: number }[] = []
  if (params.fromNode && ISLAND_NODES[params.fromNode]) {
    if (params.fromNode === targetNode) {
      return { points: [params.fromPos], segments: [], totalLength: 0 }
    }
    const np = ISLAND_NODES[params.fromNode]
    startEdges.push({ to: params.fromNode, dist: Math.hypot(np.x - params.fromPos.x, np.y - params.fromPos.y) })
  } else if (params.currentEdge) {
    const [u, v] = params.currentEdge
    if (ISLAND_NODES[u]) {
      const pu = ISLAND_NODES[u]
      startEdges.push({ to: u, dist: Math.hypot(pu.x - params.fromPos.x, pu.y - params.fromPos.y) })
    }
    if (ISLAND_NODES[v]) {
      const pv = ISLAND_NODES[v]
      startEdges.push({ to: v, dist: Math.hypot(pv.x - params.fromPos.x, pv.y - params.fromPos.y) })
    }
  } else {
    return null
  }

  dist.set(VIRTUAL_START, 0)
  unvisited.add(VIRTUAL_START)

  while (unvisited.size > 0) {
    let best: string | null = null
    let bestDist = Infinity
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity
      if (d < bestDist) {
        bestDist = d
        best = id
      }
    }
    if (!best || bestDist === Infinity) break
    if (best === targetNode) break
    unvisited.delete(best)

    const neighbors = best === VIRTUAL_START ? startEdges : (ADJACENCY.get(best) ?? [])
    for (const edge of neighbors) {
      if (!unvisited.has(edge.to)) continue
      const alt = bestDist + edge.dist
      if (alt < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, alt)
        prev.set(edge.to, best)
      }
    }
  }

  if (!prev.has(targetNode)) return null

  const nodeChain: string[] = []
  let cur: string | undefined = targetNode
  while (cur && cur !== VIRTUAL_START) {
    nodeChain.unshift(cur)
    cur = prev.get(cur)
  }

  const points: IslandPt[] = [params.fromPos]
  const segments: (readonly [string, string] | null)[] = []

  // First node reached from `fromPos`
  const firstNodeId = nodeChain[0]
  const firstNodePt = ISLAND_NODES[firstNodeId]
  if (Math.hypot(firstNodePt.x - params.fromPos.x, firstNodePt.y - params.fromPos.y) > 0.5) {
    points.push(firstNodePt)
    if (params.currentEdge) segments.push(params.currentEdge)
    else if (params.fromNode) segments.push([params.fromNode, firstNodeId])
    else segments.push(null)
  }

  for (let i = 1; i < nodeChain.length; i++) {
    const a = nodeChain[i - 1]
    const b = nodeChain[i]
    points.push(ISLAND_NODES[b])
    segments.push([a, b])
  }

  let totalLength = 0
  for (let i = 1; i < points.length; i++) {
    totalLength += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
  }

  return { points, segments, totalLength }
}

/**
 * Samples evenly spaced glowing dot positions along a routed polyline,
 * keeping every dot strictly centered on the walkable path segments.
 */
export function sampleRouteDots(points: readonly IslandPt[], spacing = 22): { x: number; y: number; dist: number }[] {
  if (points.length < 2) return []
  let totalLength = 0
  for (let i = 1; i < points.length; i++) {
    totalLength += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
  }

  const dots: { x: number; y: number; dist: number }[] = []
  let accum = 0
  let nextDotDist = spacing * 0.65

  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    const segLen = Math.hypot(b.x - a.x, b.y - a.y)
    if (segLen < 0.01) continue
    while (nextDotDist <= accum + segLen && nextDotDist <= totalLength - 10) {
      const t = (nextDotDist - accum) / segLen
      dots.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        dist: nextDotDist,
      })
      nextDotDist += spacing
    }
    accum += segLen
  }
  return dots
}
