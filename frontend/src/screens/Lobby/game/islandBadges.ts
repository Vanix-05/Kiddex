import type { IslandLandmarkId } from './islandMapData'

/**
 * Island building badges. A building's medal shows on the island map ONLY when the
 * Student's saved badges (Student.badges in the database) include that building's badge.
 * Today only the Health Center can be finished ('health'); the rest are ready for later.
 */
export const BADGE_OF: Partial<Record<IslandLandmarkId, string>> = {
  healthCenter: 'health',
  wildlifePark: 'wildlife',
  trackField: 'track',
  constructionSite: 'construction',
  barangayCenter: 'barangay',
  library: 'library',
  activityCenter: 'activity',
  palengke: 'palengke',
  heritageVillage: 'heritage',
  scienceLab: 'science',
  weatherStation: 'weather',
  spaceCenter: 'space',
  farmFishpond: 'farm',
  marineCenter: 'marine',
}

/** Each medal's center color. */
export const MEDAL_TINT: Partial<Record<IslandLandmarkId, string>> = {
  healthCenter: '#e3f5ec',
  wildlifePark: '#dff3d6',
  trackField: '#ffe2cc',
  constructionSite: '#fff0c2',
  barangayCenter: '#e6e9fb',
  library: '#f6e2d0',
  activityCenter: '#f6dcf0',
  palengke: '#ffe6c7',
  heritageVillage: '#f3e5c8',
  scienceLab: '#dcf1f6',
  weatherStation: '#dcecfb',
  spaceCenter: '#e7defa',
  farmFishpond: '#e6f4cf',
  marineCenter: '#d7f0f7',
}

/** Labels right under the island title: their medal sits on the left side so the title doesn't hide it. */
export const MEDAL_ON_SIDE: ReadonlySet<IslandLandmarkId> = new Set<IslandLandmarkId>(['constructionSite', 'scienceLab'])

/** True only when the Student has saved this building's badge. */
export function isBuildingFinished(id: IslandLandmarkId, badges: readonly string[]): boolean {
  const key = BADGE_OF[id]
  return !!key && badges.includes(key)
}
