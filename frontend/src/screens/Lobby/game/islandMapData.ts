/**
 * Data and shared walkable path network for the expanded 16:9 KIDDEX Rene Island map.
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
  actionKind: 'classroom' | 'games' | 'myRoom' | 'explore'
  actionLabel: string
}

export const ISLAND_W = 1600
export const ISLAND_H = 900

export const ISLAND_CENTER = { x: 800, y: 472 }
/** Outer beach / shoreline ellipse radii. */
export const SHORE_RX = 735
export const SHORE_RY = 376
/** Inner grass terrain ellipse radii. */
export const GRASS_RX = 682
export const GRASS_RY = 334

/** Tunable walking speed in logical 1600x900 world units per second (~2s for Classroom -> Library). */
export const ISLAND_WALK_SPEED = 290

export const ISLAND_LANDMARKS: readonly IslandLandmark[] = [
  // ---- WEST AND UPPER LEFT ----
  {
    id: 'wildlifePark',
    label: 'Wildlife Park',
    icon: 'leaf',
    group: 'west-upper-left',
    x: 205,
    y: 342,
    entrance: { x: 205, y: 372 },
    labelX: 192,
    labelY: 266,
    hitRadius: 82,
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
    x: 416,
    y: 266,
    entrance: { x: 416, y: 308 },
    labelX: 396,
    labelY: 188,
    hitRadius: 78,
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
    x: 656,
    y: 256,
    entrance: { x: 662, y: 294 },
    labelX: 650,
    labelY: 168,
    hitRadius: 74,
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
    x: 525,
    y: 392,
    entrance: { x: 512, y: 414 },
    labelX: 526,
    labelY: 320,
    hitRadius: 62,
    focusTitle: 'Health & Body Care',
    topics: ['The body', 'Hygiene', 'Nutrition', 'Disease prevention', 'Safety'],
    comingSoon: true,
    actionKind: 'games',
    actionLabel: 'Practice in All Games',
  },
  {
    id: 'barangayCenter',
    label: 'Barangay Center',
    icon: 'civic',
    group: 'central-village',
    x: 682,
    y: 500,
    entrance: { x: 682, y: 522 },
    labelX: 678,
    labelY: 422,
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
    x: 382,
    y: 508,
    entrance: { x: 366, y: 526 },
    labelX: 368,
    labelY: 426,
    hitRadius: 68,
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
    x: 654,
    y: 660,
    entrance: { x: 654, y: 692 },
    labelX: 650,
    labelY: 576,
    hitRadius: 68,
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
    x: 916,
    y: 540,
    entrance: { x: 916, y: 566 },
    labelX: 938,
    labelY: 468,
    hitRadius: 70,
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
    x: 1172,
    y: 486,
    entrance: { x: 1172, y: 512 },
    labelX: 1172,
    labelY: 412,
    hitRadius: 72,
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
    x: 912,
    y: 222,
    entrance: { x: 908, y: 244 },
    labelX: 894,
    labelY: 150,
    hitRadius: 56,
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
    x: 1126,
    y: 254,
    entrance: { x: 1118, y: 266 },
    labelX: 1130,
    labelY: 224,
    hitRadius: 54,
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
    x: 1336,
    y: 256,
    entrance: { x: 1326, y: 286 },
    labelX: 1370,
    labelY: 162,
    hitRadius: 58,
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
    x: 918,
    y: 726,
    entrance: { x: 916, y: 682 },
    labelX: 926,
    labelY: 616,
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
    x: 1272,
    y: 668,
    entrance: { x: 1212, y: 666 },
    labelX: 1326,
    labelY: 586,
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
    x: 914,
    y: 356,
    entrance: { x: 885, y: 392 },
    labelX: 914,
    labelY: 274,
    hitRadius: 94,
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
    x: 1418,
    y: 472,
    entrance: { x: 1390, y: 496 },
    labelX: 1418,
    labelY: 360,
    hitRadius: 76,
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
    x: 204,
    y: 556,
    entrance: { x: 210, y: 588 },
    labelX: 180,
    labelY: 468,
    hitRadius: 78,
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
    x: 424,
    y: 716,
    entrance: { x: 410, y: 744 },
    labelX: 486,
    labelY: 704,
    hitRadius: 88,
    focusTitle: 'Badges, Streaks & Progress',
    topics: ['Stars & XP', 'My Room lockers', 'Achievements'],
    comingSoon: false,
    actionKind: 'myRoom',
    actionLabel: 'Open My Room',
  },
  {
    id: 'pier',
    label: 'Pier',
    icon: 'sailboat',
    group: 'core',
    x: 1326,
    y: 806,
    entrance: { x: 1262, y: 774 },
    labelX: 1368,
    labelY: 750,
    hitRadius: 74,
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
 * - `j_*` / `b_*`: sandy path junctions and bends across the island
 */
export const ISLAND_NODES: Record<string, IslandPt> = {
  // Entrances (mirroring ISLAND_LANDMARKS.entrance)
  ...Object.fromEntries(ISLAND_LANDMARKS.map((lm) => [entranceNodeId(lm.id), lm.entrance])),

  // West & Upper-Left path junctions/bends
  j_wildlife: { x: 222, y: 400 },
  b_west_nw: { x: 298, y: 340 },
  j_track: { x: 416, y: 328 },
  b_north_w: { x: 546, y: 310 },
  j_construction: { x: 662, y: 312 },
  b_north_mid: { x: 784, y: 302 },

  // Science Ridge path junctions/bends
  j_science: { x: 908, y: 264 },
  b_ridge_w: { x: 1032, y: 288 },
  j_weather: { x: 1118, y: 292 },
  b_ridge_e: { x: 1226, y: 304 },
  j_space: { x: 1320, y: 318 },

  // Classroom & Central Village crossroads
  j_classroom: { x: 885, y: 428 },
  b_classroom_sw: { x: 804, y: 436 },
  b_classroom_se: { x: 994, y: 420 },
  b_ridge_drop: { x: 1070, y: 368 },
  b_space_south: { x: 1236, y: 344 },
  j_village_north: { x: 718, y: 438 },
  b_health_se: { x: 618, y: 432 },
  j_health: { x: 530, y: 434 },
  b_health_sw: { x: 472, y: 448 },
  b_lib_approach: { x: 424, y: 494 },
  j_library: { x: 374, y: 542 },

  // Barangay, Activity Center, Palengke, Heritage Village
  j_barangay: { x: 682, y: 542 },
  b_barangay_w: { x: 554, y: 548 },
  b_barangay_e: { x: 804, y: 576 },
  j_palengke: { x: 916, y: 586 },
  b_palengke_e: { x: 1054, y: 560 },
  j_heritage: { x: 1178, y: 528 },
  b_heritage_n: { x: 1068, y: 460 },

  // West coast & Trophy Hall loop
  b_west_sw: { x: 196, y: 486 },
  j_campfire: { x: 224, y: 604 },
  b_sw_bend: { x: 310, y: 696 },
  j_trophy: { x: 424, y: 754 },
  b_trophy_n: { x: 472, y: 646 },
  j_activity: { x: 654, y: 706 },
  b_south_sw: { x: 572, y: 756 },

  // Lower-right Waterfront & East coast
  j_farm: { x: 916, y: 656 },
  b_farm_w: { x: 786, y: 676 },
  j_waterfront: { x: 1110, y: 646 },
  j_marine: { x: 1152, y: 648 },
  b_pier_nw: { x: 1188, y: 718 },
  j_pier: { x: 1236, y: 764 },
  b_east_coast: { x: 1356, y: 410 },
  j_lighthouse: { x: 1368, y: 504 },
}

export type IslandEdge = readonly [string, string]

/**
 * Bidirectional walkable segments along the sandy paths and short entrance connectors.
 * Both the rendered paths and the Dijkstra router use this exact edge list.
 */
export const ISLAND_EDGES: readonly IslandEdge[] = [
  // Entrance connectors (short doorstep-to-path links)
  ['e:classroom', 'j_classroom'],
  ['e:library', 'j_library'],
  ['e:healthCenter', 'j_health'],
  ['e:barangayCenter', 'j_barangay'],
  ['e:activityCenter', 'j_activity'],
  ['e:palengke', 'j_palengke'],
  ['e:heritageVillage', 'j_heritage'],
  ['e:wildlifePark', 'j_wildlife'],
  ['e:trackField', 'j_track'],
  ['e:constructionSite', 'j_construction'],
  ['e:scienceLab', 'j_science'],
  ['e:weatherStation', 'j_weather'],
  ['e:spaceCenter', 'j_space'],
  ['e:farmFishpond', 'j_farm'],
  ['e:marineCenter', 'j_marine'],
  ['e:lighthouse', 'j_lighthouse'],
  ['e:campfire', 'j_campfire'],
  ['e:trophyHall', 'j_trophy'],
  ['e:pier', 'j_pier'],

  // Upper loop: Wildlife -> Track -> Construction -> Science Lab -> Weather -> Space Center
  ['j_wildlife', 'b_west_nw'],
  ['b_west_nw', 'j_track'],
  ['j_track', 'b_north_w'],
  ['b_north_w', 'j_construction'],
  ['j_construction', 'b_north_mid'],
  ['b_north_mid', 'j_science'],
  ['j_science', 'b_ridge_w'],
  ['b_ridge_w', 'j_weather'],
  ['j_weather', 'b_ridge_e'],
  ['b_ridge_e', 'j_space'],

  // West coast loop: Wildlife -> Campfire -> Trophy Hall
  ['j_wildlife', 'b_west_sw'],
  ['b_west_sw', 'j_campfire'],
  ['j_campfire', 'b_sw_bend'],
  ['b_sw_bend', 'j_trophy'],
  ['j_campfire', 'j_library'],

  // Central Village: Library <-> Health Center bend <-> Classroom <-> Heritage Village <-> Lighthouse
  ['j_library', 'b_lib_approach'],
  ['b_lib_approach', 'b_health_sw'],
  ['b_health_sw', 'j_health'],
  ['j_health', 'b_health_se'],
  ['b_health_se', 'j_village_north'],
  ['j_village_north', 'b_classroom_sw'],
  ['b_classroom_sw', 'j_classroom'],

  // Classroom connectors to north/east/south without crossing Classroom roof
  ['b_classroom_sw', 'j_barangay'],
  ['b_north_mid', 'b_classroom_sw'],
  ['j_classroom', 'b_classroom_se'],
  ['b_classroom_se', 'b_heritage_n'],
  ['b_heritage_n', 'j_heritage'],
  ['b_classroom_se', 'b_ridge_drop'],
  ['b_ridge_drop', 'j_weather'],
  ['b_ridge_drop', 'b_space_south'],
  ['b_space_south', 'j_space'],

  // Construction <-> Health Center connector
  ['j_construction', 'b_health_se'],

  // Barangay <-> Library / Activity Center / Palengke
  ['j_library', 'b_barangay_w'],
  ['b_barangay_w', 'j_barangay'],
  ['j_library', 'b_trophy_n'],
  ['b_trophy_n', 'j_trophy'],
  ['b_trophy_n', 'j_activity'],
  ['j_barangay', 'j_activity'],
  ['j_barangay', 'b_barangay_e'],
  ['b_barangay_e', 'j_palengke'],
  ['j_palengke', 'b_palengke_e'],
  ['b_palengke_e', 'j_heritage'],

  // Lower loop: Trophy Hall <-> Activity Center <-> Farm & Fishpond <-> Marine Center <-> Pier
  ['j_trophy', 'b_south_sw'],
  ['b_south_sw', 'j_activity'],
  ['j_activity', 'b_farm_w'],
  ['b_farm_w', 'j_farm'],
  ['j_farm', 'j_waterfront'],
  ['j_waterfront', 'b_palengke_e'],
  ['j_waterfront', 'j_marine'],
  ['j_waterfront', 'j_heritage'],
  ['j_marine', 'b_pier_nw'],
  ['b_pier_nw', 'j_pier'],

  // East coast: Space Center <-> Lighthouse <-> Heritage Village
  ['j_space', 'b_east_coast'],
  ['b_east_coast', 'j_lighthouse'],
  ['j_heritage', 'j_lighthouse'],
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

/** Coastal & interior palm positions: [x, y, scale]. */
export const ISLAND_PALMS: readonly (readonly [number, number, number])[] = [
  [174, 240, 0.85],
  [412, 168, 0.85],
  [778, 178, 0.9],
  [828, 224, 0.78],
  [1202, 178, 0.88],
  [1438, 276, 0.86],
  [1246, 316, 0.78],
  [1044, 342, 0.76],
  [78, 464, 0.9],
  [112, 594, 0.92],
  [254, 712, 0.9],
  [706, 858, 0.9],
  [796, 706, 0.8],
  [1092, 678, 0.84],
  [1160, 846, 0.74],
  [1464, 674, 0.92],
  [1336, 464, 0.82],
  [1488, 496, 0.86],
]

/** Small leafy bushes scattered gently on grass areas off walking paths: [x, y, scale]. */
export const ISLAND_BUSHES: readonly (readonly [number, number, number])[] = [
  [308, 434, 0.8],
  [316, 632, 0.85],
  [578, 788, 0.9],
  [814, 514, 0.78],
  [1080, 424, 0.78],
  [1250, 392, 0.82],
  [1054, 214, 0.78],
  [546, 206, 0.76],
  [798, 286, 0.72],
  [1078, 796, 0.76],
]

/** Gentle ocean wave accents around the oval perimeter: [x, y]. */
export const ISLAND_WAVES: readonly (readonly [number, number])[] = [
  [82, 134],
  [226, 72],
  [474, 54],
  [1112, 52],
  [1370, 80],
  [1514, 152],
  [64, 326],
  [1546, 342],
  [52, 654],
  [1548, 634],
  [126, 844],
  [352, 856],
  [618, 882],
  [974, 886],
  [1178, 868],
  [1456, 824],
]
