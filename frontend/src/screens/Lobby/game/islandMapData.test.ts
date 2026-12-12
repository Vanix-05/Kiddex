import { describe, expect, it } from 'vitest'
import {
  entranceNodeId,
  findIslandRoute,
  ISLAND_EDGES,
  ISLAND_H,
  ISLAND_LANDMARKS,
  ISLAND_NODES,
  ISLAND_W,
  ISLAND_WALK_SPEED,
  LANDMARK_BY_ID,
  sampleRouteDots,
} from './islandMapData'

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax
  const dy = by - ay
  const lenSq = dx * dx + dy * dy || 1
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq))
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t))
}

describe('expanded Rene Island map data & routing', () => {
  it('includes all 5 original landmarks and all 14 learning destinations once each', () => {
    const labels = ISLAND_LANDMARKS.map((l) => l.label)
    expect(new Set(labels).size).toBe(19)
    expect(labels).toEqual(
      expect.arrayContaining([
        'Classroom',
        'Lighthouse',
        'Campfire',
        'Trophy Hall',
        'Pier',
        'Wildlife Park',
        'Track & Field',
        'Construction Site',
        'Health Center',
        'Barangay Center',
        'Library',
        'Activity Center',
        'Palengke',
        'Heritage Village',
        'Science Lab',
        'Weather Station',
        'Space Center',
        'Farm & Fishpond',
        'Marine Center',
      ]),
    )
  })

  it('keeps every landmark, entrance, and label inside the 1600x900 16:9 stage', () => {
    for (const lm of ISLAND_LANDMARKS) {
      expect(lm.x).toBeGreaterThan(0)
      expect(lm.x).toBeLessThan(ISLAND_W)
      expect(lm.y).toBeGreaterThan(0)
      expect(lm.y).toBeLessThan(ISLAND_H)
      expect(lm.entrance.x).toBeGreaterThan(0)
      expect(lm.entrance.x).toBeLessThan(ISLAND_W)
      expect(lm.entrance.y).toBeGreaterThan(0)
      expect(lm.entrance.y).toBeLessThan(ISLAND_H)
      expect(lm.labelX).toBeGreaterThan(0)
      expect(lm.labelX).toBeLessThan(ISLAND_W)
      expect(lm.labelY).toBeGreaterThan(0)
      expect(lm.labelY).toBeLessThan(ISLAND_H)
      expect(lm.topics.length).toBeGreaterThan(0)
    }
  })

  it('connects all 19 destinations to the shared path network with no isolated landmarks', () => {
    for (const lm of ISLAND_LANDMARKS) {
      if (lm.id === 'classroom') continue
      const route = findIslandRoute({
        fromPos: LANDMARK_BY_ID.classroom.entrance,
        fromNode: entranceNodeId('classroom'),
        toLandmark: lm.id,
      })
      expect(route).not.toBeNull()
      expect(route!.points.length).toBeGreaterThan(2)
      expect(route!.points[route!.points.length - 1]).toEqual(lm.entrance)
    }
  })

  it('routes Classroom -> Library past the Barangay Center in roughly 2 seconds with centered dots', () => {
    const route = findIslandRoute({
      fromPos: LANDMARK_BY_ID.classroom.entrance,
      fromNode: entranceNodeId('classroom'),
      toLandmark: 'library',
    })
    expect(route).not.toBeNull()
    const walkSeconds = route!.totalLength / ISLAND_WALK_SPEED
    expect(walkSeconds).toBeGreaterThan(1.3)
    expect(walkSeconds).toBeLessThan(2.6)

    // Verify route follows the sandy path in front of the Barangay Center
    const passesBarangay = route!.points.some(
      (p) => Math.hypot(p.x - LANDMARK_BY_ID.barangayCenter.entrance.x, p.y - LANDMARK_BY_ID.barangayCenter.entrance.y) < 1,
    )
    expect(passesBarangay).toBe(true)

    // Every sampled dot must lie directly on a walkable ISLAND_EDGES centerline
    const dots = sampleRouteDots(route!.points, 22)
    expect(dots.length).toBeGreaterThan(10)
    for (const dot of dots) {
      let minDist = Infinity
      for (const [a, b] of ISLAND_EDGES) {
        const pa = ISLAND_NODES[a]
        const pb = ISLAND_NODES[b]
        minDist = Math.min(minDist, segDist(dot.x, dot.y, pa.x, pa.y, pb.x, pb.y))
      }
      expect(minDist).toBeLessThan(0.01)
    }
  })

  it('reroutes cleanly mid-walk from the current path edge and refuses missing routes', () => {
    const a = ISLAND_NODES.h_3
    const b = ISLAND_NODES.m_top
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }

    const reroute = findIslandRoute({
      fromPos: mid,
      currentEdge: ['h_3', 'm_top'],
      toLandmark: 'palengke',
    })
    expect(reroute).not.toBeNull()
    expect(reroute!.points[0]).toEqual(mid)
    // Next point must be one of the active edge's endpoints (never cuts across grass)
    expect([a, b]).toContainEqual(reroute!.points[1])
    expect(reroute!.points[reroute!.points.length - 1]).toEqual(LANDMARK_BY_ID.palengke.entrance)

    const missing = findIslandRoute({
      fromPos: { x: 100, y: 100 },
      fromNode: 'nonexistent_node',
      toLandmark: 'library',
    })
    expect(missing).toBeNull()
  })

  it('marks unfinished destinations Coming soon and keeps Science Ridge labels & hit areas separate on 844x390 landscape', () => {
    expect(LANDMARK_BY_ID.classroom.comingSoon).toBe(false)
    expect(LANDMARK_BY_ID.trophyHall.comingSoon).toBe(false)
    expect(LANDMARK_BY_ID.library.comingSoon).toBe(true)
    // The interactive island buildings: open, and their buttons go inside.
    expect(LANDMARK_BY_ID.healthCenter.comingSoon).toBe(false)
    expect(LANDMARK_BY_ID.healthCenter.actionKind).toBe('building')
    expect(LANDMARK_BY_ID.spaceCenter.comingSoon).toBe(false)
    expect(LANDMARK_BY_ID.spaceCenter.actionKind).toBe('building')
    expect(LANDMARK_BY_ID.scienceLab.comingSoon).toBe(true)

    const scale = Math.min(844 / ISLAND_W, 390 / ISLAND_H)
    const ridge = [LANDMARK_BY_ID.scienceLab, LANDMARK_BY_ID.weatherStation, LANDMARK_BY_ID.spaceCenter]
    for (let i = 0; i < ridge.length; i++) {
      for (let j = i + 1; j < ridge.length; j++) {
        const a = ridge[i]
        const b = ridge[j]
        // Label centers stay separated cleanly at 844x390 landscape scale
        const labelDistPx = Math.hypot((a.labelX - b.labelX) * scale, (a.labelY - b.labelY) * scale)
        expect(labelDistPx).toBeGreaterThan(75)
        // Building center hit areas don't swallow adjacent centers
        const buildingDist = Math.hypot(a.x - b.x, a.y - b.y)
        expect(buildingDist).toBeGreaterThan(Math.max(a.hitRadius, b.hitRadius) * 1.4)
      }
    }
  })
})
