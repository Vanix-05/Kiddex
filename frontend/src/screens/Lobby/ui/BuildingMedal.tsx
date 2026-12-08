import type { IslandIconName, IslandLandmarkId } from '../game/islandMapData'
import { LANDMARK_BY_ID } from '../game/islandMapData'
import { MEDAL_TINT } from '../game/islandBadges'
import { IslandIconArt } from './islandIcons'

/** Small gold medal (the Finish screen medal look) with the building's own icon in the middle. */
export function MiniMedal({ icon = 'cross', tint = '#e3f5ec', health = true }: { icon?: IslandIconName; tint?: string; health?: boolean }) {
  return (
    <svg viewBox="0 0 40 48" width="1em" height="1.2em" aria-hidden="true" focusable="false">
      <path d="M12 28 7 46l7-4 4 6 5-17z" fill="#e5644f" stroke="var(--color-card-border)" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M28 28l5 18-7-4-4 6-5-17z" fill="#f08a5d" stroke="var(--color-card-border)" strokeWidth="2.2" strokeLinejoin="round" />
      <circle cx="20" cy="19" r="17" fill="#f6c94d" stroke="var(--color-card-border)" strokeWidth="2.6" />
      <circle cx="20" cy="19" r="11.5" fill={tint} stroke="#e0a93a" strokeWidth="2" />
      {health ? (
        <path d="M17 11.5h6v4.5h4.5v6H23v4.5h-6V22h-4.5v-6H17z" fill="#7fd1b0" stroke="var(--color-card-border)" strokeWidth="1.8" strokeLinejoin="round" />
      ) : (
        <g transform="translate(11 10) scale(0.75)">
          <IslandIconArt name={icon} />
        </g>
      )}
      <path d="M8.5 12a13 13 0 0 1 6-6" fill="none" stroke="#fff6d6" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

/** The medal of one island building: its own center color and its map label icon. */
export function BuildingMedal({ id }: { id: IslandLandmarkId }) {
  const lm = LANDMARK_BY_ID[id]
  return <MiniMedal icon={lm.icon} tint={MEDAL_TINT[id]} health={id === 'healthCenter'} />
}
