/**
 * Data and shared walkable path network for the 16:9 KIDDEX Island map.
 * Every x/y here is traced from assets/island/rene-island.webp (1600x900).
 * If the picture changes, re-trace these coordinates so landmarks, labels,
 * and walkable sandy paths stay aligned.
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
    x: 318,
    y: 318,
    entrance: { x: 314, y: 374 },
    labelX: 312,
    labelY: 242,
    hitRadius: 90,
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
    x: 492,
    y: 292,
    entrance: { x: 472, y: 344 },
    labelX: 482,
    labelY: 226,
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
    x: 684,
    y: 262,
    entrance: { x: 684, y: 320 },
    labelX: 682,
    labelY: 198,
    hitRadius: 76,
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
    x: 546,
    y: 386,
    entrance: { x: 528, y: 422 },
    labelX: 548,
    labelY: 332,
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
    x: 682,
    y: 486,
    entrance: { x: 682, y: 534 },
    labelX: 682,
    labelY: 414,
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
    x: 444,
    y: 492,
    entrance: { x: 476, y: 524 },
    labelX: 444,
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
    x: 680,
    y: 656,
    entrance: { x: 680, y: 706 },
    labelX: 680,
    labelY: 606,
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
    x: 912,
    y: 538,
    entrance: { x: 912, y: 576 },
    labelX: 924,
    labelY: 474,
    hitRadius: 74,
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
    x: 1118,
    y: 488,
    entrance: { x: 1112, y: 548 },
    labelX: 1118,
    labelY: 404,
    hitRadius: 76,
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
    x: 906,
    y: 238,
    entrance: { x: 874, y: 266 },
    labelX: 896,
    labelY: 184,
    hitRadius: 68,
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
    x: 1068,
    y: 246,
    entrance: { x: 1066, y: 294 },
    labelX: 1080,
    labelY: 158,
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
    x: 1246,
    y: 286,
    entrance: { x: 1222, y: 326 },
    labelX: 1255,
    labelY: 212,
    hitRadius: 66,
    focusTitle: 'Astronomy & Sky Observation',
    topics: ['Sun', 'Moon', 'Earth', 'Planets', 'Sky observation'],
    comingSoon: false,
    actionKind: 'building',
    actionLabel: 'Go inside',
  },

  // ---- LOWER-RIGHT WATERFRONT ----
  {
    id: 'farmFishpond',
    label: 'Farm & Fishpond',
    icon: 'sprout',
    group: 'lower-right-waterfront',
    x: 930,
    y: 704,
    entrance: { x: 890, y: 636 },
    labelX: 948,
    labelY: 598,
    hitRadius: 96,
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
    x: 1216,
    y: 632,
    entrance: { x: 1126, y: 632 },
    labelX: 1224,
    labelY: 556,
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
    x: 888,
    y: 374,
    entrance: { x: 842, y: 432 },
    labelX: 894,
    labelY: 294,
    hitRadius: 100,
    focusTitle: 'Your Section Classroom',
    topics: ['Ollie & Today’s Mission', 'Classmates', 'Star Students', 'Class Garden'],
    comingSoon: false,
    actionKind: 'classroom',
    actionLabel: 'Enter Classroom',
  },
  {
    id: 'lighthouse',
    label: 'Lighthouse',
    icon: 'lighthouse',
    group: 'core',
    x: 1322,
    y: 454,
    entrance: { x: 1254, y: 492 },
    labelX: 1326,
    labelY: 356,
    hitRadius: 66,
    focusTitle: 'Island Lookout',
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
    x: 310,
    y: 550,
    entrance: { x: 382, y: 556 },
    labelX: 304,
    labelY: 478,
    hitRadius: 72,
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
    x: 472,
    y: 668,
    entrance: { x: 382, y: 626 },
    labelX: 496,
    labelY: 564,
    hitRadius: 84,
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
    x: 1192,
    y: 768,
    entrance: { x: 1140, y: 734 },
    labelX: 1202,
    labelY: 726,
    hitRadius: 60,
    focusTitle: 'Harbor & Sailboat',
    topics: ['Welcome dock', 'Ocean breeze'],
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

  // West & Upper-Left path junctions/bends traced from updated rene-island.webp
  w_arch: { x: 332, y: 394 },
  w_bend: { x: 248, y: 422 },
  w_coast: { x: 222, y: 462 },
  c_west: { x: 248, y: 522 },
  h_1: { x: 400, y: 386 },
  h_2: { x: 454, y: 376 },
  h_3: { x: 500, y: 372 },
  c_east: { x: 406, y: 590 },
  t_bend: { x: 430, y: 580 },
  l_mid: { x: 462, y: 544 },
  l_path: { x: 492, y: 530 },
  m_west: { x: 540, y: 526 },
  m_vert: { x: 534, y: 472 },
  m_top: { x: 536, y: 432 },
  m_a: { x: 582, y: 414 },
  m_b: { x: 632, y: 402 },
  m_c: { x: 646, y: 364 },
  m_d: { x: 664, y: 332 },
  n_1: { x: 684, y: 320 },
  n_2: { x: 734, y: 310 },
  n_3: { x: 784, y: 294 },
  sci_path: { x: 836, y: 272 },
  n_4: { x: 936, y: 296 },
  n_5: { x: 996, y: 304 },
  n_6: { x: 1056, y: 314 },
  n_7: { x: 1134, y: 340 },
  n_8: { x: 1192, y: 354 },
  e_1: { x: 1215, y: 374 },
  e_2: { x: 1230, y: 415 },
  e_3: { x: 1238, y: 466 },
  e_4: { x: 1224, y: 514 },
  e_5: { x: 1104, y: 548 },
  hv_1: { x: 906, y: 462 },
  hv_2: { x: 1002, y: 454 },
  hv_3: { x: 1036, y: 430 },
  hv_4: { x: 1114, y: 412 },
  hv_5: { x: 1206, y: 410 },
  hv_6: { x: 1026, y: 512 },
  cl: { x: 814, y: 452 },
  p_1: { x: 786, y: 472 },
  p_2: { x: 764, y: 514 },
  p_3: { x: 794, y: 554 },
  p_4: { x: 980, y: 572 },
  p_5: { x: 1062, y: 552 },
  mid_1: { x: 572, y: 544 },
  mid_2: { x: 616, y: 540 },
  mid_3: { x: 740, y: 534 },
  a_1: { x: 558, y: 610 },
  a_2: { x: 576, y: 662 },
  a_3: { x: 618, y: 682 },
  a_4: { x: 744, y: 668 },
  a_5: { x: 774, y: 642 },
  a_6: { x: 822, y: 632 },
  f_1: { x: 656, y: 718 },
  f_2: { x: 642, y: 742 },
  f_3: { x: 620, y: 760 },
  f_4: { x: 598, y: 774 },
  mr_1: { x: 1094, y: 596 },
  mr_2: { x: 1110, y: 616 },
  pr_1: { x: 1144, y: 682 },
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
