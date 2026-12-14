import { TracedRig, type Emotion, type RigLook, type RigFace, type RigPivots } from '../TracedRig'
import { sparkyParts } from './sparkyParts.generated'

/**
 * Joints on pet_sparky.png, in PNG pixels. Sparky is drawn on the shared pet
 * body (same torso, arms and legs as the fox), so those joints are the fox's.
 * The wings were cut out of the art (assets/companions/sparky/) and flap
 * around where they meet his back.
 */
const sparkyPivots: RigPivots = {
  feet: [2500, 4650],
  middle: [2500, 3030],
  body: [2500, 3970],
  belly: [2500, 3040],
  neck: [2500, 2610],
  eyeLine: [2500, 1795],
  shoulderLeft: [2090, 2683],
  shoulderRight: [2910, 2683],
  hipLeft: [2157, 3970],
  hipRight: [2843, 3970],
  wingLeft: [1990, 2800],
  wingRight: [3010, 2800],
}

/** The face: the shared buddy eyes (as on the fox), his own snout and fang. */
const sparkyFace: RigFace = {
  eyes: {
    left: { cx: 1997, cy: 1795, rx: 153, ry: 313 },
    right: { cx: 3003, cy: 1795, rx: 153, ry: 313 },
  },
  mouth: { x: 2500, y: 2262, w: 170, h: 28 },
  cheeks: { left: [1840, 2190], right: [3160, 2190] },
  colors: { lid: '#DF6C6C', outline: '#7B5061', blush: '#FF828D' },
}

/** Sparky the dragon: the Space Center reward buddy. He flies (never walks). */
export function SparkyRig({
  className,
  label = 'Sparky',
  emotion,
  ...look
}: {
  className?: string
  label?: string
  emotion?: Emotion
} & RigLook) {
  return (
    <TracedRig
      parts={sparkyParts}
      pivots={sparkyPivots}
      face={sparkyFace}
      emotion={emotion}
      {...look}
      label={label}
      className={className}
      legsBehindBody
      flying
    />
  )
}
