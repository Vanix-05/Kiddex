import type { ReactNode } from 'react'
import type { AccessoryId } from '../../setup/customizeData'
import type { RigFace, RigPivots } from './types'

/** Where an accessory is drawn: inside the rig's head group, or its body group (so it moves with it). */
const ACCESSORY_SLOT: Record<AccessoryId, 'head' | 'body' | null> = {
  glasses: 'head',
  starClip: 'head',
  flowerYellow: 'head',
  bow: 'head',
  flowerPink: 'head',
  scarf: 'body',
  stethoscope: 'body',
  // My Room Dress Up extras (unlock by level).
  cap: 'head',
  sunglasses: 'head',
  headphones: 'head',
  crown: 'head',
}

const INK = '#5b3a22'

/**
 * Accessories drawn in the rig's own 5000 x 5000 space. Every size comes from
 * the eye distance, so they fit every companion. Shapes from the Customize
 * mockup (cb.tpl.html), each drawn in its own small box and scaled up.
 */
export function RigAccessories({
  extras,
  slot,
  face,
  pivots,
}: {
  extras: readonly AccessoryId[]
  slot: 'head' | 'body'
  face: RigFace
  pivots: RigPivots
}) {
  const { left, right } = face.eyes
  const d = right.cx - left.cx // eye distance
  const midX = (left.cx + right.cx) / 2
  const eyeY = (left.cy + right.cy) / 2
  const [neckX, neckY] = pivots.neck

  /** Draws a small box's shapes with its centre at (x, y), `width` wide. */
  const place = (x: number, y: number, width: number, box: [w: number, h: number], children: ReactNode) => {
    const s = width / box[0]
    return (
      <g transform={`translate(${x - (box[0] * s) / 2} ${y - (box[1] * s) / 2}) scale(${s})`}>{children}</g>
    )
  }

  const flower = (petals: string) => (
    <>
      <g fill={petals} stroke={INK} strokeWidth="3">
        <circle cx="24" cy="10" r="9" />
        <circle cx="38" cy="22" r="9" />
        <circle cx="31" cy="38" r="9" />
        <circle cx="16" cy="38" r="9" />
        <circle cx="10" cy="22" r="9" />
      </g>
      <circle cx="24" cy="25" r="8" fill="#fbd34d" stroke={INK} strokeWidth="3" />
    </>
  )

  const draw = (id: AccessoryId) => {
    switch (id) {
      case 'glasses': {
        // Lens centres 80 apart in the mockup's box = the eye distance.
        const s = d / 80
        return (
          <g transform={`translate(${left.cx - 40 * s} ${eyeY - 32 * s}) scale(${s})`}>
            <g fill="rgba(255,255,255,.25)" stroke={INK} strokeWidth="6">
              <circle cx="40" cy="32" r="28" />
              <circle cx="120" cy="32" r="28" />
            </g>
            <path d="M68 30 q12-8 24 0" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
          </g>
        )
      }
      case 'starClip':
        return place(
          midX - 0.7 * d,
          eyeY - 0.84 * d,
          0.5 * d,
          [44, 44],
          <path
            d="M22 3l5 12 13 1-10 8 4 13-12-7-12 7 4-13-10-8 13-1z"
            fill="#fbd34d"
            stroke={INK}
            strokeWidth="3"
            strokeLinejoin="round"
          />,
        )
      case 'flowerYellow':
        return place(midX - 0.7 * d, eyeY - 0.84 * d, 0.56 * d, [48, 48], flower('#fff'))
      case 'flowerPink':
        return place(midX + 0.7 * d, eyeY - 0.82 * d, 0.56 * d, [48, 48], flower('#ffb3c7'))
      case 'bow':
        return place(
          midX,
          eyeY - 0.9 * d,
          0.85 * d,
          [84, 50],
          <>
            <path
              d="M42 25 L6 6 Q0 25 6 44 Z M42 25 L78 6 Q84 25 78 44Z"
              fill="#7aa8f0"
              stroke={INK}
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <circle cx="42" cy="25" r="9" fill="#9cc0f7" stroke={INK} strokeWidth="4" />
          </>,
        )
      case 'scarf': {
        // Band across the neck, tail hanging on the right.
        const width = 1.35 * d
        const s = width / 112
        return (
          <g transform={`translate(${neckX - 62 * s} ${neckY - 22 * s}) scale(${s})`}>
            <path
              d="M6 16 Q62 40 118 16 L118 34 Q62 58 6 34Z"
              fill="#7fd1b0"
              stroke={INK}
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path d="M78 40 L70 90 L92 86 L92 38Z" fill="#7fd1b0" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            <path d="M20 24 Q62 44 104 24" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="6 8" opacity=".8" />
          </g>
        )
      }
      case 'stethoscope': {
        // A toy stethoscope hung around the neck like the scarf: a mint tube with the
        // pink ear tips hanging on the left and the round pink chest piece on the right.
        // Both ends curve in onto the chest, so buddies with high arms (Monkey) don't hide them.
        const width = 1.35 * d
        const s = width / 112
        const tube = (path: string) => (
          <>
            <path d={path} fill="none" stroke={INK} strokeWidth="12" />
            <path d={path} fill="none" stroke="#7fd1b0" strokeWidth="6" />
          </>
        )
        return (
          <g transform={`translate(${neckX - 62 * s} ${neckY - 22 * s}) scale(${s})`} strokeLinecap="round" strokeLinejoin="round">
            {tube('M16 22 Q62 50 106 22')}
            {tube('M16 22 Q20 46 36 58')}
            {tube('M36 58 L30 70 M36 58 L44 68')}
            {tube('M106 22 Q104 50 86 62')}
            <circle cx="29" cy="73" r="5.5" fill="#f59ab3" stroke={INK} strokeWidth="4" />
            <circle cx="46" cy="71" r="5.5" fill="#f59ab3" stroke={INK} strokeWidth="4" />
            <circle cx="82" cy="72" r="13" fill="#f59ab3" stroke={INK} strokeWidth="5" />
            <circle cx="82" cy="72" r="6" fill="#fbd0dc" stroke={INK} strokeWidth="3" />
          </g>
        )
      }
      case 'sunglasses': {
        // Same frame as the glasses, with dark lenses and a little shine.
        const s = d / 80
        return (
          <g transform={`translate(${left.cx - 40 * s} ${eyeY - 32 * s}) scale(${s})`}>
            <g fill="#3d2c3e" stroke={INK} strokeWidth="6" strokeLinejoin="round">
              <path d="M8 10 H72 V38 Q72 62 40 62 Q8 62 8 38Z" />
              <path d="M88 10 H152 V38 Q152 62 120 62 Q88 62 88 38Z" />
            </g>
            <path d="M72 18 Q80 12 88 18" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
            <path d="M20 20 L34 20 M100 20 L114 20" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".7" />
          </g>
        )
      }
      case 'cap':
        // A round cap on top of the head, brim to the front.
        return place(
          midX,
          eyeY - 1.1 * d,
          2.7 * d,
          [200, 124],
          <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
            <path d="M14 96 Q12 10 100 8 Q188 10 186 96Z" fill="#f27f6b" />
            <path d="M100 10 V92 M56 20 Q44 50 46 94 M144 20 Q156 50 154 94" fill="none" strokeWidth="3.5" opacity=".55" />
            <path d="M2 94 Q100 132 198 94 Q100 108 2 94Z" fill="#e0614d" />
            <circle cx="100" cy="9" r="8" fill="#e0614d" />
          </g>,
        )
      case 'crown':
        // A small gold crown sitting on top of the head.
        return place(
          midX,
          eyeY - 1.6 * d,
          1.35 * d,
          [120, 84],
          <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
            <path d="M8 76 L4 18 L32 44 L60 6 L88 44 L116 18 L112 76Z" fill="#fbd34d" />
            <path d="M10 64 H110" fill="none" strokeWidth="3.5" opacity=".6" />
            <circle cx="60" cy="50" r="8" fill="#f2836b" />
            <circle cx="30" cy="58" r="5.5" fill="#7aa8f0" />
            <circle cx="90" cy="58" r="5.5" fill="#7fd1b0" />
          </g>,
        )
      case 'headphones':
        // A band over the head, a round cup over each ear.
        return place(
          midX,
          eyeY - 0.35 * d,
          3.1 * d,
          [300, 220],
          <g stroke={INK} strokeWidth="6" strokeLinejoin="round">
            <path d="M32 150 Q30 8 150 8 Q270 8 268 150" fill="none" strokeWidth="22" stroke={INK} />
            <path d="M32 150 Q30 8 150 8 Q270 8 268 150" fill="none" strokeWidth="12" stroke="#f59ab3" />
            <rect x="4" y="120" width="56" height="92" rx="26" fill="#f59ab3" />
            <rect x="240" y="120" width="56" height="92" rx="26" fill="#f59ab3" />
            <rect x="18" y="138" width="28" height="56" rx="14" fill="#fbd0dc" strokeWidth="4" />
            <rect x="254" y="138" width="28" height="56" rx="14" fill="#fbd0dc" strokeWidth="4" />
          </g>,
        )
      default:
        return null
    }
  }

  const mine = extras.filter((id) => ACCESSORY_SLOT[id] === slot)
  if (!mine.length) return null
  return (
    <g data-accessories={slot}>
      {mine.map((id) => (
        <g key={id}>{draw(id)}</g>
      ))}
    </g>
  )
}
