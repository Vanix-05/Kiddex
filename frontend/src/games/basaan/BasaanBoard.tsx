import { Heart, PawPrint } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type Ref,
} from 'react'
import { isLongPrompt } from '../longText'
import type { QuizQuestion } from '../quiz-show/quizRound'
import {
  aimYOf,
  asleep,
  blobAngle,
  blobScale,
  blobY,
  faceBlob,
  FLY_S,
  HORIZON,
  inView,
  newPlaza,
  nextPlaza,
  NO_INPUT,
  PPD,
  scored,
  sinkOf,
  tick,
  WARN_S,
  wrap,
  type Blob,
  type CoverKind,
  type Plaza,
  type PlazaEvent,
  type PlazaInput,
} from './plaza'
import styles from './BasaanBoard.module.css'

/*
 * Basaan's play area: a fiesta plaza seen in first person, filling the whole
 * screen (GameFrame fullBoard). The top bar, the buddy, Buddy Help and the
 * feedback card float on it, so the part the Student aims in (the "window")
 * is the screen right of the buddy column on a laptop, and left of it on a
 * phone. The plaza goes all the way around: turning moves every piece of it.
 *
 * The simulation (plaza.ts) runs in a requestAnimationFrame loop; each frame
 * writes transforms and a few attributes straight to the SVG (no React render
 * per frame). React renders only when something changes (a blob winds up, a
 * splat, the answer…).
 *
 * Controls:
 * - Mouse: point to aim (near the window's edge turns), hold the button to
 *   spray. Space (hold) ducks. Arrow keys / WASD move the aim and turn.
 *   F or J (hold) also sprays. 1–4 turn to face that blob.
 * - Touch: drag anywhere on the plaza to move the aim (past the edge turns);
 *   hold Spray, hold Duck (beside the plaza, above the buddy on phones).
 */

const LETTERS = ['A', 'B', 'C', 'D'] as const
const LETTER_COLORS = ['game-letter-a', 'game-letter-b', 'game-letter-c', 'game-letter-d']
const c = (name: string) => `var(--color-${name})`
const INK = c('card-border')

/** The view: scene units tall, from this y (laptop / phone). The phone is zoomed in so signs stay readable. */
const VIEW = { normal: { y0: -130, h: 760 }, short: { y0: 40, h: 520 } } as const
/** The window the Student aims in (design px): right of the buddy column on a laptop, left of it on a phone. */
const WINDOW = { normal: { x0: 322, right: 0 }, short: { x0: 0, right: 352 } } as const
/** Phones: blobs stand no nearer than this, so the signs stay above the buttons. */
const PHONE_NEAR = 0.5
/** How far (scene units) ducking lowers the eyes. */
const DUCK_DROP = 80
/** A touch drag on the plaza: scene units of aim per screen px. */
const DRAG_GAIN = 1.25

/** Far things around the plaza (angle, kind) and the cover-free props nearer in. */
const FAR: readonly { a: number; kind: 'church' | 'house' | 'tree' | 'bell' }[] = [
  { a: 0, kind: 'church' },
  { a: 40, kind: 'tree' },
  { a: 62, kind: 'house' },
  { a: 95, kind: 'tree' },
  { a: 120, kind: 'house' },
  { a: 150, kind: 'tree' },
  { a: 180, kind: 'bell' },
  { a: -150, kind: 'house' },
  { a: -122, kind: 'tree' },
  { a: -95, kind: 'house' },
  { a: -62, kind: 'tree' },
  { a: -36, kind: 'house' },
]
const POSTS: readonly number[] = [-160, -110, -55, 25, 70, 115, 165]

export interface BasaanHandle {
  /** Keys 1–4: turn to face that blob. */
  face: (index: number) => void
}

export type PlazaMoment = 'aim' | 'warn' | 'splat' | 'wiped' | 'empty' | 'dodged' | 'duck'

/** What carries on from one question to the next. */
export type Carry = Pick<Plaza, 'hearts' | 'points' | 'splats' | 'water' | 'yaw'>
const carryOf = (p: Plaza): Carry => ({ hearts: p.hearts, points: p.points, splats: p.splats, water: p.water, yaw: p.yaw })

export interface BasaanBoardProps {
  q: QuizQuestion
  number: number
  teacher: string
  subject: string
  buddyName: string
  /** The Student's shirt and skin colors (the sleeve and hand holding the blaster). */
  sleeve: string
  skin?: string
  /** The whole stage (design px). */
  w: number
  h: number
  short: boolean
  /** Phones and tablets: show the stick and the Spray / Duck buttons. */
  touch: boolean
  calm: boolean
  paused: boolean
  /** What carries on from the last question (hearts, points, water, facing), or null for the first. */
  carry: Carry | null
  /** Splash points this round (the parent keeps them). */
  points: number
  /** Hearts, points, water or facing changed (an answer, a splat): kept for the next question and Results. */
  onCarry: (carry: Carry) => void
  /** A blob was washed: its answer is the answer. */
  onWash: (index: number) => void
  onMoment: (moment: PlazaMoment) => void
  /** Dev states (no loop moves them). */
  demo?: 'duck' | 'splat' | 'question' | 'right' | 'wrong' | 'help'
  handle?: Ref<BasaanHandle>
}

/** A sign's lines and font size: long answers get a smaller font, then two lines. */
function signText(text: string): { lines: string[]; size: number; w: number } {
  const len = text.length
  if (len <= 16) return { lines: [text], size: 24, w: Math.max(116, len * 13.5 + 56) }
  if (len <= 24) return { lines: [text], size: 20, w: len * 11.2 + 50 }
  const words = text.split(' ')
  let best = { a: text, b: '', diff: Infinity }
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ')
    const b = words.slice(i).join(' ')
    const diff = Math.abs(a.length - b.length)
    if (diff < best.diff) best = { a, b, diff }
  }
  const longest = Math.max(best.a.length, best.b.length)
  const size = longest > 22 ? 17 : 19
  return { lines: best.b ? [best.a, best.b] : [text], size, w: Math.min(330, longest * size * 0.56 + 50) }
}

/* ------------------------------------------------------------------ drawings */

function Church() {
  return (
    <g fill={c('plaza-far')}>
      <rect x="-150" y="150" width="300" height="100" />
      <path d="M-150 150 L0 92 L150 150 Z" />
      <rect x="-210" y="78" width="70" height="172" />
      <path d="M-216 80 L-175 36 L-134 80 Z" />
      <rect x="140" y="104" width="56" height="146" />
      <path d="M134 106 L168 72 L202 106 Z" />
      <g fill={c('plaza-far-shade')}>
        <path d="M-26 250 v-50 a26 26 0 0 1 52 0 v50 Z" />
        <circle cy="128" r="14" />
        <rect x="-186" y="108" width="22" height="30" rx="11" />
        <rect x="-60" y="172" width="18" height="30" rx="9" />
        <rect x="42" y="172" width="18" height="30" rx="9" />
      </g>
    </g>
  )
}

function FarThing({ kind }: { kind: 'house' | 'tree' | 'bell' }) {
  if (kind === 'tree')
    return (
      <g fill={c('plaza-tree')}>
        <circle cx="-20" cy={HORIZON - 40} r="44" />
        <circle cx="34" cy={HORIZON - 26} r="34" />
      </g>
    )
  if (kind === 'bell')
    return (
      <g fill={c('plaza-far')}>
        <rect x="-40" y={HORIZON - 150} width="80" height="150" />
        <path d={`M-48 ${HORIZON - 148} L0 ${HORIZON - 200} L48 ${HORIZON - 148} Z`} />
        <path d={`M-14 ${HORIZON - 110} a14 14 0 0 1 28 0 v14 h-28 Z`} fill={c('plaza-far-shade')} />
      </g>
    )
  return (
    <g fill={c('plaza-far')}>
      <rect x="-70" y={HORIZON - 70} width="140" height="70" />
      <path d={`M-84 ${HORIZON - 68} L0 ${HORIZON - 116} L84 ${HORIZON - 68} Z`} />
      <rect x="-44" y={HORIZON - 50} width="24" height="22" rx="4" fill={c('plaza-far-shade')} />
      <rect x="20" y={HORIZON - 50} width="24" height="22" rx="4" fill={c('plaza-far-shade')} />
    </g>
  )
}

/** A bamboo pole with a paper lantern (between the bunting strings). */
function Post() {
  return (
    <g strokeLinejoin="round">
      <rect x="-5" y={HORIZON - 190} width="10" height="230" rx="4" fill={c('plaza-post')} stroke={INK} strokeWidth="2" />
      <ellipse cx="0" cy={HORIZON - 150} rx="16" ry="20" fill={c('plaza-flag2')} stroke={INK} strokeWidth="2" />
      <path d={`M-16 ${HORIZON - 150} h32`} stroke={INK} strokeWidth="1.5" />
    </g>
  )
}

function Stall({ w, h, tint }: { w: number; h: number; tint: string }) {
  const n = 7
  const x = -w / 2
  return (
    <g strokeLinejoin="round">
      <ellipse cy="4" rx={w * 0.58} ry="11" fill={c('game-shadow')} />
      <rect x={x + 8} y={-h} width="10" height={h} fill={c('plaza-post')} stroke={INK} strokeWidth="2.5" />
      <rect x={-x - 18} y={-h} width="10" height={h} fill={c('plaza-post')} stroke={INK} strokeWidth="2.5" />
      <rect x={x} y={-h * 0.46} width={w} height={h * 0.46} rx="6" fill={c('plaza-counter')} stroke={INK} strokeWidth="2.5" />
      <rect x={x} y={-h * 0.46} width={w} height="12" rx="4" fill={c('plaza-wood')} stroke={INK} strokeWidth="2.5" />
      {Array.from({ length: 4 }, (_, i) => {
        const gx = x + 30 + i * ((w - 60) / 3)
        const gy = -h * 0.46
        return i % 2 === 0 ? (
          <rect key={i} x={gx - 7} y={gy - 26} width="14" height="26" rx="4" fill={c(i === 0 ? 'plaza-flag1' : 'plaza-flag3')} stroke={INK} strokeWidth="2" />
        ) : (
          <ellipse key={i} cx={gx} cy={gy - 8} rx="16" ry="9" fill={c('plaza-goods')} stroke={INK} strokeWidth="2" />
        )
      })}
      <rect x={x - 14} y={-h - 34} width={w + 28} height="40" fill={tint} stroke={INK} strokeWidth="2.5" />
      {Array.from({ length: n }, (_, i) =>
        i % 2 ? <rect key={i} x={x - 14 + ((w + 28) / n) * i} y={-h - 34} width={(w + 28) / n} height="40" fill={c('plaza-awning-stripe')} /> : null,
      )}
      <path d={`M${x - 14} ${-h + 6} ${Array.from({ length: n }, () => `q ${(w + 28) / n / 2} 18 ${(w + 28) / n} 0`).join(' ')}`} fill={tint} stroke={INK} strokeWidth="2.5" />
      <rect x={x - 14} y={-h - 34} width={w + 28} height="40" fill="none" stroke={INK} strokeWidth="2.5" />
    </g>
  )
}

function Barrel() {
  return (
    <g strokeLinejoin="round">
      <ellipse cy="4" rx="50" ry="10" fill={c('game-shadow')} />
      <path d="M-40 -100 C-50 -62 -50 -38 -40 0 H40 C50 -38 50 -62 40 -100 Z" fill={c('plaza-wood')} stroke={INK} strokeWidth="2.8" />
      <ellipse cy="-100" rx="40" ry="11" fill={c('plaza-wood-light')} stroke={INK} strokeWidth="2.8" />
      <path d="M-46 -72 H46 M-46 -28 H46" stroke={c('plaza-wood-dark')} strokeWidth="6" />
    </g>
  )
}

function Crates() {
  const box = (bx: number, by: number, k: number, key: number) => (
    <g key={key} transform={`translate(${bx} ${by}) scale(${k})`}>
      <rect x="-40" y="-72" width="80" height="72" rx="4" fill={c('plaza-crate')} stroke={INK} strokeWidth="2.6" />
      <path d="M-40 -72 L40 0 M-40 0 L40 -72" stroke={c('plaza-crate-line')} strokeWidth="3" />
      <rect x="-40" y="-72" width="80" height="72" rx="4" fill="none" stroke={INK} strokeWidth="2.6" />
    </g>
  )
  return (
    <g>
      <ellipse cy="4" rx="92" ry="10" fill={c('game-shadow')} />
      {box(-40, 0, 1, 0)}
      {box(40, 0, 0.92, 1)}
    </g>
  )
}

/** A small kariton (cart) with big wheels. */
function Kariton() {
  return (
    <g strokeLinejoin="round">
      <ellipse cy="4" rx="96" ry="10" fill={c('game-shadow')} />
      <rect x="-86" y="-96" width="172" height="62" rx="6" fill={c('plaza-wood')} stroke={INK} strokeWidth="2.6" />
      <path d="M-86 -76 H86 M-86 -56 H86" stroke={c('plaza-wood-dark')} strokeWidth="2" opacity="0.6" />
      <rect x="-94" y="-104" width="188" height="14" rx="5" fill={c('plaza-wood-light')} stroke={INK} strokeWidth="2.6" />
      <circle cx="-50" cy="-24" r="24" fill={c('plaza-wood-light')} stroke={INK} strokeWidth="2.6" />
      <circle cx="50" cy="-24" r="24" fill={c('plaza-wood-light')} stroke={INK} strokeWidth="2.6" />
      <circle cx="-50" cy="-24" r="5" fill={INK} />
      <circle cx="50" cy="-24" r="5" fill={INK} />
    </g>
  )
}

function Cover({ kind, tint }: { kind: CoverKind; tint: string }) {
  if (kind === 'stall') return <Stall w={150} h={150} tint={tint} />
  if (kind === 'barrel') return <Barrel />
  if (kind === 'crates') return <Crates />
  return <Kariton />
}

function Sign({ i, text, state }: { i: number; text: string; state?: 'ring' | 'wrong' | 'asleep' }) {
  const { lines, size, w } = signText(text)
  const h = lines.length > 1 ? size * 2.3 + 14 : 44
  const border = state === 'asleep' ? c('game-shadow') : state === 'ring' ? c('game-right') : state === 'wrong' ? c('game-wrong') : c(LETTER_COLORS[i])
  return (
    <g opacity={state === 'asleep' ? 0.55 : 1}>
      {state === 'ring' && <rect x={-w / 2 - 8} y={-h / 2 - 8} width={w + 16} height={h + 16} rx="20" fill="none" stroke={c('game-right')} strokeWidth="4" strokeDasharray="8 6" />}
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="14" fill={c('input-bg')} stroke={border} strokeWidth="3.5" />
      <circle cx={-w / 2 + 2} cy={-h / 2 + 2} r="13" fill={state === 'asleep' ? c('text-subtle') : c(LETTER_COLORS[i])} stroke={c('input-bg')} strokeWidth="2.5" />
      <text x={-w / 2 + 2} y={-h / 2 + 7} textAnchor="middle" fontFamily="var(--font-display)" fontWeight="700" fontSize="14" fill={c('input-bg')}>
        {LETTERS[i]}
      </text>
      <text textAnchor="middle" fontFamily="var(--font-display)" fontWeight="600" fontSize={size} fill={c('text')}>
        {lines.map((line, k) => (
          <tspan key={k} x="0" y={lines.length > 1 ? (k === 0 ? -size * 0.25 : size * 0.95) : size * 0.36}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  )
}

export type BlobLook = 'idle' | 'warn' | 'wash' | 'clean' | 'shake' | 'asleep'

/** A mud blob (its feet at 0,0, unscaled), with its sign on a stick. */
function MudBlob({ look, flip }: { look: BlobLook; flip: boolean }) {
  const clean = look === 'clean'
  const body = clean ? c('plaza-clean') : c('plaza-mud')
  return (
    <g transform={`scale(${flip ? -1 : 1} 1)`} strokeLinejoin="round" strokeLinecap="round">
      <ellipse cy="2" rx="58" ry="12" fill={c('game-shadow')} />
      {!clean && <ellipse rx="54" ry="9" fill={c('plaza-mud-ball')} opacity="0.6" />}
      <path d="M30 -58 L26 -118" stroke={c('plaza-post')} strokeWidth="7" />
      <path
        d="M-52 0 C-62 -34 -48 -92 0 -96 C48 -92 62 -34 52 0 C40 4 34 -6 26 2 C16 8 8 -4 0 2 C-10 8 -16 -4 -26 2 C-34 6 -42 -4 -52 0 Z"
        fill={body}
        stroke={INK}
        strokeWidth="3"
      />
      {!clean && <path d="M-44 -54 q-6 18 0 26 M42 -40 q6 14 -2 22" stroke={c('plaza-mud-dark')} strokeWidth="5" fill="none" />}
      <path d="M-30 -74 q14 -14 30 -12" stroke={c('plaza-cloud')} strokeWidth="6" opacity={clean ? 0.9 : 0.35} fill="none" />
      <path d="M34 -44 q14 -8 4 -22" stroke={INK} strokeWidth="3" fill={body} />
      {look === 'warn' && (
        <g>
          <path d="M-46 -52 q-30 -22 -20 -54" stroke={INK} strokeWidth="3" fill="none" />
          <circle cx="-66" cy="-112" r="16" fill={c('plaza-mud-ball')} stroke={INK} strokeWidth="2.5" />
        </g>
      )}
      {look === 'asleep' ? (
        <g stroke={INK} strokeWidth="3" fill="none">
          <path d="M-26 -56 q8 6 16 0 M8 -56 q8 6 16 0" />
          <path d="M-8 -34 q6 4 12 0" />
          <g transform="translate(-60 -86)">
            <path d="M0 0 V-46" stroke={c('plaza-post')} strokeWidth="5" />
            <path d="M0 -46 h34 v22 h-34 Z" fill={c('plaza-cloud')} strokeWidth="2.5" />
          </g>
        </g>
      ) : (
        <g>
          <ellipse cx="-17" cy="-58" rx="12" ry="14" fill={c('plaza-cloud')} stroke={INK} strokeWidth="2.5" />
          <ellipse cx="15" cy="-58" rx="12" ry="14" fill={c('plaza-cloud')} stroke={INK} strokeWidth="2.5" />
          <circle cx={look === 'shake' ? -21 : -14} cy="-55" r="5.5" fill={c('plaza-eye')} />
          <circle cx={look === 'shake' ? 11 : 18} cy="-55" r="5.5" fill={c('plaza-eye')} />
          {clean ? (
            <path d="M-14 -30 q14 14 28 0" stroke={INK} strokeWidth="3" fill={c('plaza-mouth')} />
          ) : look === 'wash' ? (
            <ellipse cy="-28" rx="8" ry="9" fill={c('plaza-mud-dark')} stroke={INK} strokeWidth="2.5" />
          ) : (
            <path d="M-14 -32 q14 10 28 -4" stroke={INK} strokeWidth="3" fill="none" />
          )}
          {!clean && look !== 'wash' && <path d="M-30 -78 l14 6 M28 -78 l-14 6" stroke={INK} strokeWidth="3.5" />}
          {clean && (
            <>
              <ellipse cx="-30" cy="-40" rx="7" ry="4" fill={c('plaza-cheek')} />
              <ellipse cx="30" cy="-40" rx="7" ry="4" fill={c('plaza-cheek')} />
            </>
          )}
        </g>
      )}
      {look === 'shake' &&
        [0, 1, 2].map((n) => <path key={n} d={`M${-70 - n * 10} ${-70 + n * 22} q-8 6 0 12 M${70 + n * 10} ${-70 + n * 22} q8 6 0 12`} stroke={INK} strokeWidth="3" fill="none" />)}
    </g>
  )
}

function Burst({ text }: { text: string }) {
  const n = 12
  const pts = Array.from({ length: n * 2 }, (_, k) => {
    const a = (k / (n * 2)) * Math.PI * 2
    const r = k % 2 ? 46 : 62
    return `${Math.cos(a) * r * 1.6},${Math.sin(a) * r}`
  }).join(' ')
  return (
    <g>
      <polygon points={pts} fill={c('plaza-tank')} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <text y="10" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="700" fontSize="30" fill={c('text')}>
        {text}
      </text>
    </g>
  )
}

function Tag({ text, tone }: { text: string; tone: 'right' | 'wrong' | 'help' | 'gold' }) {
  const bg = { right: c('game-right-pill'), wrong: c('plaza-warn'), help: c('game-letter-c'), gold: c('game-star-edge') }[tone]
  const w = text.length * 11.5 + 34
  return (
    <g>
      <rect x={-w / 2} y="-19" width={w} height="38" rx="19" fill={bg} stroke={c('input-bg')} strokeWidth="3" />
      <text y="7" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="600" fontSize="20" fill={c('input-bg')}>
        {text}
      </text>
    </g>
  )
}

function Sparkles() {
  return (
    <g fill={c('plaza-cloud')} stroke={c('plaza-water-deep')} strokeWidth="2">
      {[
        [-70, -120, 1],
        [64, -140, 0.8],
        [86, -60, 0.7],
        [-90, -40, 0.6],
        [0, -170, 0.9],
      ].map(([dx, dy, k], n) => (
        <path key={n} transform={`translate(${dx} ${dy}) scale(${k})`} d="M0 -16 L4 -4 L16 0 L4 4 L0 16 L-4 4 L-16 0 L-4 -4 Z" />
      ))}
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <circle key={`b${n}`} cx={-70 + n * 28} cy={-30 - (n % 3) * 40} r={8 + (n % 3) * 3} fill={c('plaza-tank')} />
      ))}
    </g>
  )
}

/** The Student's toy water blaster from behind, held in a sleeve of their shirt color. */
function Blaster({ sleeve, skin, tankRef }: { sleeve: string; skin?: string; tankRef: Ref<SVGRectElement> }) {
  const hand = skin ?? c('plaza-skin')
  return (
    <g transform="rotate(-16)" strokeLinejoin="round" strokeLinecap="round">
      <path d="M60 170 C40 120 70 80 96 60 L150 110 C130 140 120 170 120 200 Z" fill={sleeve} stroke={INK} strokeWidth="3.5" />
      <ellipse cx="96" cy="58" rx="30" ry="24" fill={hand} stroke={INK} strokeWidth="3.5" />
      <path d="M-30 -10 C-34 -46 0 -62 60 -56 L120 -50 C140 -48 146 -20 132 -6 L100 30 C80 46 20 48 -10 30 Z" fill={c('plaza-blaster')} stroke={INK} strokeWidth="3.5" />
      <rect x="-86" y="-42" width="70" height="24" rx="10" fill={c('plaza-nozzle')} stroke={INK} strokeWidth="3.5" />
      <rect x="-100" y="-46" width="20" height="32" rx="7" fill={c('plaza-nozzle-tip')} stroke={INK} strokeWidth="3.5" />
      <rect x="16" y="-112" width="92" height="64" rx="22" fill={c('plaza-tank')} stroke={INK} strokeWidth="3.5" />
      <clipPath id="basaan-tank">
        <rect x="18" y="-110" width="88" height="60" rx="20" />
      </clipPath>
      <rect ref={tankRef} x="16" y="-108" width="92" height="64" fill={c('plaza-water')} clipPath="url(#basaan-tank)" />
      <rect x="16" y="-112" width="92" height="64" rx="22" fill="none" stroke={INK} strokeWidth="3.5" />
      <path d="M30 -100 q10 -6 22 -4" stroke={c('plaza-cloud')} strokeWidth="4" fill="none" />
      <path d="M40 24 q-6 26 10 40 q20 6 26 -12 q2 -20 -10 -30 Z" fill={hand} stroke={INK} strokeWidth="3.5" />
    </g>
  )
}

/* ------------------------------------------------------------------ the board */

interface View {
  looks: BlobLook[]
  hearts: number
  /** Splat on the screen (a number restarts it). */
  splat: number
  /** Off-screen blobs, by side. */
  left: number[]
  right: number[]
  warn: number | null
  empty: boolean
  ducked: boolean
  spraying: boolean
}

export function BasaanBoard({
  q,
  number,
  teacher,
  subject,
  buddyName,
  sleeve,
  skin,
  w,
  h,
  short,
  touch,
  calm,
  paused,
  carry,
  points,
  onCarry,
  onWash,
  onMoment,
  demo,
  handle,
}: BasaanBoardProps) {
  const n = q.choices.length
  const view = short ? VIEW.short : VIEW.normal
  const win = short ? WINDOW.short : WINDOW.normal
  const winX0 = win.x0
  const winX1 = w - win.right
  const k = h / view.h
  const unitsW = w / k
  const centerU = (winX0 + winX1) / 2 / k
  const half = (winX1 - winX0) / k / PPD / 2
  const bottom = view.y0 + view.h
  const answered = q.picked !== null
  const pickedIndex = answered ? q.choices.indexOf(q.picked!) : -1
  const rightIndex = q.choices.findIndex((ch) => ch === q.card.answer || ch.trim().toLowerCase() === q.card.answer.trim().toLowerCase())
  const removedIndex = q.removed ? q.choices.indexOf(q.removed) : -1

  // The plaza for this question (a new one, or the next one keeping hearts, points and facing).
  const [plaza0] = useState<Plaza>(() => {
    const easy = number <= 2
    const near = short ? PHONE_NEAR : 1
    // Phones see less of the plaza: the first questions' blobs spread a little past the edges (an arrow shows them).
    const spread = Math.max(half, 46)
    // The widest sign decides how far apart the blobs stand.
    const gap = (Math.max(...q.choices.map((ch) => signText(ch).w)) + 24) / PPD
    if (!demo) return carry ? nextPlaza({ ...newPlaza(n), ...carry }, n, easy, spread, near, gap) : newPlaza(n, { easy, half: spread, near, gap })
    // Dev states: a still picture, turned a little off the blob in focus.
    let p = { ...newPlaza(n, { easy: true, half: spread, near, gap, random: steady(4) }), points: 120, hearts: demo === 'splat' || demo === 'wrong' || demo === 'right' ? 2 : 3 }
    p = { ...p, blobs: p.blobs.map((b) => ({ ...b, out: 1, wantOut: true, timer: 999 })), nextThrow: 999 }
    const target = demo === 'help' ? 0 : Math.max(0, rightIndex)
    const b = p.blobs[target]
    p = { ...p, yaw: wrap(blobAngle(b) + 8), aimX: -8, aimY: aimYOf(b) }
    if (demo === 'question') p = { ...p, blobs: p.blobs.map((x) => (x.index === target ? { ...x, wash: 0.6 } : x)), water: 0.55 }
    if (demo === 'duck') p = { ...p, water: 0.85, ducked: true, mud: { from: (target + 1) % n, t: WARN_S + FLY_S * 0.35 } }
    return p
  })
  const live = useRef<Plaza>(plaza0)

  const [v, setV] = useState<View>(() => ({
    looks: plaza0.blobs.map((b) => (b.wash > 0 ? 'wash' : plaza0.mud?.from === b.index ? 'warn' : 'idle')),
    hearts: plaza0.hearts,
    splat: demo === 'splat' ? 1 : 0,
    left: [],
    right: [],
    warn: null,
    empty: false,
    ducked: demo === 'duck',
    spraying: demo === 'question',
  }))

  // Input (held keys, the mouse, the stick, the buttons).
  const input = useRef({
    keys: new Set<string>(),
    mouse: null as { x: number; y: number } | null,
    mouseSpray: false,
    drag: null as { id: number; x: number; y: number } | null,
    sprayBtn: false,
    duckBtn: false,
    dragMove: { x: 0, y: 0 },
  })

  const rootRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<SVGGElement>(null)
  const ringItems = useRef<(SVGGElement | null)[]>([])
  const blobItems = useRef<(SVGGElement | null)[]>([])
  const blobBodies = useRef<(SVGGElement | null)[]>([])
  const coverItems = useRef<(SVGGElement | null)[]>([])
  const washRing = useRef<SVGGElement>(null)
  const washArc = useRef<SVGCircleElement>(null)
  const crossRef = useRef<SVGGElement>(null)
  const streamRef = useRef<SVGGElement>(null)
  const streamPaths = useRef<(SVGPathElement | null)[]>([])
  const mudRef = useRef<SVGGElement>(null)
  const cartRef = useRef<SVGGElement>(null)
  const blasterRef = useRef<SVGGElement>(null)
  const tankRef = useRef<SVGRectElement>(null)
  const floorRef = useRef<SVGGElement>(null)
  const buntingRef = useRef<SVGGElement>(null)
  const waterRef = useRef<HTMLSpanElement>(null)
  const dotRefs = useRef<(HTMLSpanElement | null)[]>([])
  const duckAmount = useRef(demo === 'duck' ? 1 : 0)

  const grip = useMemo(
    () => (short ? { x: winX1 / k + 50, y: bottom - 24 } : { x: winX1 / k - 110, y: bottom - 70 }),
    [short, winX1, k, bottom],
  )
  const bk = short ? 0.62 : 0.78
  const nozzle = { x: grip.x - 104 * bk, y: grip.y - 2 * bk }

  /** Screen x (scene units) of an angle, and whether it's near enough to draw. */
  const xOf = useCallback((angle: number, yaw: number) => centerU + wrap(angle - yaw) * PPD, [centerU])

  // ---------- Draw one frame (transforms only) ----------
  const draw = useCallback(
    (p: Plaza, sprayOn: boolean) => {
      const duck = duckAmount.current
      const lift = -DUCK_DROP * duck
      worldRef.current?.setAttribute('transform', `translate(0 ${lift})`)
      // Far ring and poles.
      ringItems.current.forEach((el) => {
        if (!el) return
        const a = Number(el.dataset.a)
        const x = xOf(a, p.yaw)
        const show = x > -500 && x < unitsW + 500
        el.style.display = show ? '' : 'none'
        if (show) el.setAttribute('transform', `translate(${x} 0)`)
      })
      // Floor lines run to one point on the horizon; turning slides their feet.
      const shift = ((((-p.yaw * PPD) % 230) + 230) % 230) - 115
      floorRef.current?.querySelectorAll<SVGPathElement>('path[data-k]').forEach((el) => {
        const bx = (Number(el.dataset.k) - 10) * 230 + shift
        el.setAttribute('d', `M${centerU + bx * 0.06} ${HORIZON} L${centerU + bx} ${bottom + DUCK_DROP + 20}`)
      })
      buntingRef.current?.setAttribute('transform', `translate(${((((-p.yaw * PPD) % 320) + 320) % 320) - 320} 0)`)
      // Blobs and their cover.
      p.blobs.forEach((b, i) => {
        const el = blobItems.current[i]
        const cov = coverItems.current[i]
        const s = blobScale(b.depth)
        const y = blobY(b.depth)
        const x = xOf(blobAngle(b), p.yaw)
        const cx = xOf(b.angle, p.yaw)
        const show = Math.abs(cx - centerU) < unitsW + 300
        if (el) {
          el.style.display = show ? '' : 'none'
          if (show) el.setAttribute('transform', `translate(${x} ${y}) scale(${s})`)
        }
        if (cov) {
          cov.style.display = show ? '' : 'none'
          if (show) cov.setAttribute('transform', `translate(${cx} ${y + 6}) scale(${s})`)
        }
        blobBodies.current[i]?.setAttribute('transform', `translate(0 ${sinkOf(b)})`)
      })
      // Wash ring on the blob being sprayed.
      const hitBlob = p.blobs.find((b) => b.wash > 0.02 && !b.asleep)
      if (washRing.current) {
        if (hitBlob && !p.done) {
          const s = blobScale(hitBlob.depth)
          washRing.current.style.display = ''
          washRing.current.setAttribute('transform', `translate(${xOf(blobAngle(hitBlob), p.yaw)} ${aimYOf(hitBlob) + lift}) scale(${s})`)
          const len = 2 * Math.PI * 70
          washArc.current?.setAttribute('stroke-dasharray', `${len * hitBlob.wash} ${len}`)
        } else washRing.current.style.display = 'none'
      }
      // Crosshair and the stream.
      const ax = centerU + p.aimX * PPD
      const ay = p.aimY + lift
      crossRef.current?.setAttribute('transform', `translate(${ax} ${ay})`)
      if (crossRef.current) crossRef.current.style.display = p.done || duck > 0.5 ? 'none' : ''
      if (streamRef.current) {
        streamRef.current.style.display = sprayOn ? '' : 'none'
        if (sprayOn) {
          const mid = { x: nozzle.x + (ax - nozzle.x) * 0.35, y: Math.min(nozzle.y, ay) - 90 }
          const d = `M${nozzle.x} ${nozzle.y} Q ${mid.x} ${mid.y} ${ax} ${ay}`
          streamPaths.current.forEach((el) => el?.setAttribute('d', d))
          streamRef.current.querySelector('[data-splash]')?.setAttribute('transform', `translate(${ax} ${ay})`)
        }
      }
      // Mud in the air: from the blob toward the Student, growing.
      if (mudRef.current) {
        const m = p.mud
        if (m && m.t >= WARN_S) {
          const b = p.blobs[m.from]
          const t = Math.min(1, (m.t - WARN_S) / FLY_S)
          const from = { x: xOf(blobAngle(b), p.yaw), y: blobY(b.depth) + (sinkOf(b) - 110) * blobScale(b.depth) + lift }
          const to = { x: centerU + (from.x - centerU) * 0.25, y: view.y0 + view.h * 0.5 }
          const x = from.x + (to.x - from.x) * t
          const y = from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 120
          mudRef.current.style.display = ''
          mudRef.current.setAttribute('transform', `translate(${x} ${y}) scale(${1 + t * t * 5})`)
        } else mudRef.current.style.display = 'none'
      }
      cartRef.current?.setAttribute('transform', `translate(0 ${(1 - duck) * 320})`)
      blasterRef.current?.setAttribute(
        'transform',
        `translate(${grip.x + duck * 40} ${grip.y + duck * 70 + (sprayOn && !calm ? Math.sin(performance.now() / 40) * 2 : 0)}) scale(${bk})`,
      )
      tankRef.current?.setAttribute('y', String(-108 + 60 * (1 - p.water)))
      if (waterRef.current) waterRef.current.style.width = `${p.water * 100}%`
      // Compass: every blob's place around the Student (the middle third is the view).
      p.blobs.forEach((b, i) => {
        const el = dotRefs.current[i]
        if (!el) return
        const off = wrap(blobAngle(b) - p.yaw) / 180
        el.style.left = `${50 + off * 50}%`
      })
    },
    [xOf, unitsW, centerU, bottom, view, grip, bk, nozzle.x, nozzle.y, calm],
  )

  // An answer: points, and a wrong one turns to show the right blob. (Looks follow from the props.)
  const handled = useRef(false)
  useEffect(() => {
    if (!answered || handled.current) return
    handled.current = true
    const right = pickedIndex === rightIndex
    let p = scored(live.current, right)
    if (!right && rightIndex >= 0) p = faceBlob(p, rightIndex)
    p = { ...p, done: true, mud: null }
    live.current = p
    onCarry(carryOf(p))
  }, [answered, pickedIndex, rightIndex, onCarry])

  // Buddy Help: one wrong blob gives up.
  useEffect(() => {
    if (removedIndex < 0) return
    live.current = asleep(live.current, removedIndex)
  }, [removedIndex])


  // Keys 1–4: face that blob.
  useImperativeHandle(handle, () => ({
    face: (index: number) => {
      if (live.current.done) return
      live.current = faceBlob(live.current, index)
    },
  }))

  // Held keys (move aim, turn, spray, duck).
  useEffect(() => {
    if (demo) return
    const keysOf = (e: KeyboardEvent) => e.key.toLowerCase()
    const tracked = new Set(['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's', ' ', 'f', 'j'])
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (document.activeElement instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return
      const key = keysOf(e)
      if (!tracked.has(key)) return
      e.preventDefault()
      input.current.keys.add(key)
    }
    const up = (e: KeyboardEvent) => input.current.keys.delete(keysOf(e))
    const clear = () => input.current.keys.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
    }
  }, [demo])

  // ---------- The loop ----------
  const eventsRef = useRef<(before: Plaza, p: Plaza, list: PlazaEvent[]) => void>(() => {})
  const pausedRef = useRef(paused)
  useEffect(() => {
    pausedRef.current = paused
    if (paused) input.current.keys.clear()
  }, [paused])
  const cb = useRef({ onWash, onMoment, onCarry })
  useEffect(() => {
    cb.current = { onWash, onMoment, onCarry }
  })

  useEffect(() => {
    if (demo) return
    let raf = 0
    let last = performance.now()
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!pausedRef.current) {
        const p = step(dt)
        draw(p, p.spraying)
      }
      raf = requestAnimationFrame(frame)
    }
    const step = (dt: number): Plaza => {
      const i = input.current
      const keys = i.keys
      const kx = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0)
      const ky = (keys.has('arrowdown') || keys.has('s') ? 1 : 0) - (keys.has('arrowup') || keys.has('w') ? 1 : 0)
      let p = live.current
      // The mouse sets the aim directly; at the window's edges it turns.
      let turn = 0
      if (i.mouse) {
        const rect = rootRef.current?.getBoundingClientRect()
        if (rect) {
          const sx = ((i.mouse.x - rect.left) / rect.width) * w
          const sy = ((i.mouse.y - rect.top) / rect.height) * h
          const edge = (winX1 - winX0) * 0.07
          const inWindow = sx > winX0 - 40 && sx < winX1 + 40
          if (!inWindow) turn = 0
          else if (sx > winX1 - edge) turn = Math.min(1, (sx - (winX1 - edge)) / edge)
          else if (sx < winX0 + edge && sx > winX0 - 40) turn = -Math.min(1, (winX0 + edge - sx) / edge)
          const aimX = Math.max(-half * 0.9, Math.min(half * 0.9, (sx / k - centerU) / PPD))
          const aimY = Math.max(210, Math.min(560, sy / k + view.y0 + DUCK_DROP * duckAmount.current))
          if (p.turnTo === null && inWindow) p = { ...p, aimX, aimY }
        }
      }
      // A touch drag moves the aim by how far the finger went.
      const drag = i.dragMove
      if (drag.x || drag.y) {
        p = { ...p, aimX: p.aimX + (drag.x * DRAG_GAIN) / k / PPD, aimY: Math.max(210, Math.min(560, p.aimY + (drag.y * DRAG_GAIN) / k)) }
        i.dragMove = { x: 0, y: 0 }
      }
      const inp: PlazaInput = {
        ...NO_INPUT,
        turn,
        aimDx: kx,
        aimDy: ky,
        spray: i.mouseSpray || i.sprayBtn || keys.has('f') || keys.has('j'),
        duck: i.duckBtn || keys.has(' '),
      }
      const before = p
      p = tick(p, inp, dt, half)
      duckAmount.current += ((p.ducked ? 1 : 0) - duckAmount.current) * Math.min(1, dt * 12)
      live.current = p
      eventsRef.current(before, p, p.events)
      return p
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
    // The loop reads everything else through refs.
  }, [demo, draw, half, k, centerU, winX0, winX1, w, h, view])

  // Events → what React shows (looks, hearts, splat, side arrows). Kept in a ref the loop calls.
  const lastSides = useRef('')
  const handleEvents = (before: Plaza, p: Plaza, events: PlazaEvent[]) => {
    for (const e of events) {
      if (e.kind === 'washed') cb.current.onWash(e.index)
      else if (e.kind === 'warn') {
        setV((s) => ({ ...s, warn: e.index, looks: s.looks.map((l, i) => (i === e.index ? 'warn' : l)) }))
        cb.current.onMoment('warn')
      } else if (e.kind === 'throw') setV((s) => ({ ...s, warn: null, looks: s.looks.map((l, i) => (i === e.index && l === 'warn' ? 'idle' : l)) }))
      else if (e.kind === 'splat') {
        setV((s) => ({ ...s, hearts: p.hearts, splat: s.splat + 1 }))
        cb.current.onCarry(carryOf(p))
        cb.current.onMoment(events.some((x) => x.kind === 'wiped') ? 'wiped' : 'splat')
      } else if (e.kind === 'dodged') cb.current.onMoment('dodged')
      else if (e.kind === 'empty') cb.current.onMoment('empty')
    }
    // Looks follow the wash meter (open mouth while being washed).
    const washing = p.blobs.map((b) => b.wash > 0.05)
    const wasWashing = before.blobs.map((b) => b.wash > 0.05)
    if (washing.some((x, i) => x !== wasWashing[i]) && !p.done)
      setV((s) => ({ ...s, looks: s.looks.map((l, i) => (l === 'asleep' || l === 'warn' ? l : washing[i] ? 'wash' : 'idle')) }))
    if (p.ducked !== before.ducked) {
      setV((s) => ({ ...s, ducked: p.ducked }))
      if (p.ducked) cb.current.onMoment('duck')
    }
    if (p.spraying !== before.spraying) setV((s) => ({ ...s, spraying: p.spraying }))
    const empty = p.water <= 0.01
    if (empty !== before.water <= 0.01) setV((s) => ({ ...s, empty }))
    // Off-screen blobs: an arrow on that side.
    const left: number[] = []
    const right: number[] = []
    for (const b of p.blobs) {
      if (inView(p, b, half)) continue
      ;(wrap(blobAngle(b) - p.yaw) < 0 ? left : right).push(b.index)
    }
    const key = `${left.join()}|${right.join()}`
    if (key !== lastSides.current) {
      lastSides.current = key
      setV((s) => ({ ...s, left, right }))
    }
  }

  useEffect(() => {
    eventsRef.current = handleEvents
  })

  // First frame (and after a resize) before the loop's first step; dev states stay this picture.
  useLayoutEffect(() => {
    if (demo === 'duck') duckAmount.current = 1
    draw(live.current, demo === 'question')
  }, [draw, demo])

  // ---------- Pointer input ----------
  // Some browsers refuse capture for a pointer that already ended; play on anyway.
  const capture = (e: ReactPointerEvent<Element>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // ignore
    }
  }
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (demo || answered) return
    if (e.pointerType === 'mouse') {
      if (e.button !== 0) return
      input.current.mouse = { x: e.clientX, y: e.clientY }
      input.current.mouseSpray = true
      capture(e)
      return
    }
    // Touch: drag on the plaza moves the aim.
    input.current.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    capture(e)
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') {
      // Over a button (Spray, Duck, Buddy Help) the mouse is not aiming.
      const onControl = e.target instanceof Element && e.target.closest('button')
      input.current.mouse = onControl && !input.current.mouseSpray ? null : { x: e.clientX, y: e.clientY }
      return
    }
    const d = input.current.drag
    if (d && d.id === e.pointerId) {
      const rect = rootRef.current?.getBoundingClientRect()
      const scale = rect ? w / rect.width : 1
      input.current.dragMove = { x: input.current.dragMove.x + (e.clientX - d.x) * scale, y: input.current.dragMove.y + (e.clientY - d.y) * scale }
      input.current.drag = { ...d, x: e.clientX, y: e.clientY }
    }
  }
  const onPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') input.current.mouseSpray = false
    if (input.current.drag?.id === e.pointerId) input.current.drag = null
  }
  const onPointerLeave = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && !input.current.mouseSpray) input.current.mouse = null
  }

  const press = (which: 'sprayBtn' | 'duckBtn', on: boolean, e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    if (demo) return
    if (on) capture(e)
    input.current[which] = on && !answered
    setPressed((p) => ({ ...p, [which]: on && !answered }))
  }
  const [pressed, setPressed] = useState({ sprayBtn: false, duckBtn: false })

  // ---------- Things that stay put this question ----------
  const order = useMemo(() => plaza0.blobs.map((b, i) => ({ i, depth: b.depth })).sort((a, b) => a.depth - b.depth), [plaza0])
  const tints = [c('plaza-awning-red'), c('plaza-awning-blue'), c('plaza-awning-green'), c('plaza-awning-red')]
  const flags = ['plaza-flag1', 'plaza-flag2', 'plaza-flag3', 'plaza-flag4', 'plaza-flag5', 'plaza-cloud']
  const signState = (i: number): 'ring' | 'wrong' | 'asleep' | undefined => {
    if (i === removedIndex) return 'asleep'
    if (answered && pickedIndex !== rightIndex) return i === pickedIndex ? 'wrong' : i === rightIndex ? 'ring' : undefined
    return undefined
  }
  const pickedRight = answered && pickedIndex === rightIndex
  /** Each blob's look: the answer and Buddy Help win over what the plaza says. */
  const lookOf = (i: number): BlobLook =>
    i === removedIndex ? 'asleep' : answered ? (i === pickedIndex ? (pickedRight ? 'clean' : 'shake') : pickedRight ? 'shake' : 'idle') : v.looks[i]
  const firstQs = number <= 2

  const hint = answered
    ? null
    : v.warn !== null && v.warn !== removedIndex && !v.ducked
      ? { tone: 'warn' as const, text: touch ? 'Mud coming! Hold Duck!' : 'Mud coming! Hold Space to duck!' }
      : v.empty
        ? { tone: 'warn' as const, text: touch ? 'Out of water! Hold Duck to refill.' : 'Out of water! Hold Space to refill.' }
        : v.ducked
          ? { tone: 'ok' as const, text: 'Safe behind the cart! Your water refills.' }
          : firstQs
            ? { tone: undefined, text: touch ? 'Drag to aim. Hold Spray on the right answer.' : 'Point at the right answer. Hold the mouse button to spray.' }
            : null

  return (
    <div
      ref={rootRef}
      className={styles.board}
      style={{ width: w, height: h }}
      data-short={short || undefined}
      data-calm={calm || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onLostPointerCapture={onPointerEnd}
      onPointerLeave={onPointerLeave}
      onContextMenu={(e) => e.preventDefault()}
    >
      <svg viewBox={`0 ${view.y0} ${unitsW} ${view.h}`} className={styles.svg} aria-hidden="true">
        <defs>
          <linearGradient id="basaan-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={c('plaza-sky-top')} />
            <stop offset="1" stopColor={c('plaza-sky-low')} />
          </linearGradient>
          <linearGradient id="basaan-ground" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={c('plaza-ground')} />
            <stop offset="1" stopColor={c('plaza-ground-near')} />
          </linearGradient>
        </defs>
        <g ref={worldRef}>
          <rect x="0" y={view.y0 - 10} width={unitsW} height={HORIZON - view.y0 + 10} fill="url(#basaan-sky)" />
          {FAR.map((f, i) => (
            <g key={`f${i}`} ref={(el) => void (ringItems.current[i] = el)} data-a={f.a}>
              {f.kind === 'church' ? <Church /> : <FarThing kind={f.kind} />}
            </g>
          ))}
          <g ref={floorRef}>
            <rect x="0" y={HORIZON} width={unitsW} height={bottom - HORIZON + DUCK_DROP + 40} fill="url(#basaan-ground)" />
            <g stroke={c('plaza-tile')} strokeWidth="2">
              {Array.from({ length: 21 }, (_, j) => (
                <path key={j} data-k={j} />
              ))}
              {Array.from({ length: 9 }, (_, j) => {
                const y = HORIZON + 360 * Math.pow((j + 1) / 9, 1.8)
                return <path key={`r${j}`} d={`M0 ${y} H${unitsW}`} />
              })}
            </g>
            <rect x="0" y={HORIZON - 3} width={unitsW} height="6" fill={c('plaza-tile')} />
          </g>
          {POSTS.map((a, i) => (
            <g key={`p${i}`} ref={(el) => void (ringItems.current[FAR.length + i] = el)} data-a={a}>
              <Post />
            </g>
          ))}
          {/* Banderitas across the sky: a repeating string that slides as the Student turns. */}
          <g ref={buntingRef}>
            {[0, 1].map((row) => {
              const y0 = (short ? 120 : 40) + row * 40
              const sag = row ? 24 : 36
              return (
                <g key={row}>
                  {Array.from({ length: Math.ceil(unitsW / 320) + 2 }, (_, seg) => {
                    const x0 = seg * 320
                    return (
                      <g key={seg}>
                        <path d={`M${x0} ${y0} Q ${x0 + 160} ${y0 + sag * 2} ${x0 + 320} ${y0}`} stroke={c('plaza-string')} strokeWidth="2" fill="none" />
                        {Array.from({ length: 7 }, (_, f) => {
                          const t = (f + 0.5) / 7
                          const fx = x0 + 320 * t
                          const fy = y0 + sag * 4 * t * (1 - t)
                          return <path key={f} d={`M${fx - 11} ${fy} L${fx + 11} ${fy} L${fx} ${fy + 24} Z`} fill={c(flags[(f + seg + row * 2) % flags.length])} stroke={c('plaza-cloud')} strokeWidth="1" />
                        })}
                      </g>
                    )
                  })}
                </g>
              )
            })}
          </g>
          {/* Blobs, each behind its cover; further ones first. */}
          {order.map(({ i }) => {
            const b: Blob = plaza0.blobs[i]
            const look = lookOf(i)
            return (
              <g key={`b${i}`}>
                <g ref={(el) => void (blobItems.current[i] = el)}>
                  <g ref={(el) => void (blobBodies.current[i] = el)}>
                    <MudBlob look={look} flip={b.side < 0} />
                    {look === 'warn' && (
                      <g transform={`translate(${66 * (b.side < 0 ? 1 : -1)} -160)`} className={calm ? undefined : styles.warnPulse}>
                        <circle r="18" fill={c('warn-bg')} stroke={c('plaza-warn')} strokeWidth="3" />
                        <text y="8" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="700" fontSize="24" fill={c('plaza-warn')}>
                          !
                        </text>
                      </g>
                    )}
                    {look === 'clean' && (
                      <>
                        <Sparkles />
                        <g transform="translate(0 -230)">
                          <Burst text="Linis!" />
                        </g>
                      </>
                    )}
                  </g>
                </g>
                <g ref={(el) => void (coverItems.current[i] = el)}>
                  <Cover kind={b.cover} tint={tints[i % tints.length]} />
                  {/* The answer sign hangs on the front of the cover: always readable, hidden blob or not. */}
                  <g transform={`translate(0 ${-4 / blobScale(b.depth)}) scale(${1 / blobScale(b.depth)})`}>
                    <g transform="translate(0 30)">
                      <Sign i={i} text={q.choices[i]} state={signState(i)} />
                    </g>
                    {answered && i === rightIndex && !pickedRight && (
                      <g transform="translate(0 -14)">
                        <Tag text="Right answer" tone="right" />
                      </g>
                    )}
                    {answered && i === pickedIndex && !pickedRight && (
                      <g transform="translate(0 -14)">
                        <Tag text="Not this one" tone="wrong" />
                      </g>
                    )}
                    {!answered && look === 'asleep' && (
                      <g transform="translate(0 -14)">
                        <Tag text="Not this one" tone="help" />
                      </g>
                    )}
                  </g>
                </g>
              </g>
            )
          })}
          {/* The wash ring (fills while the spray stays on one blob). */}
          <g ref={washRing} style={{ display: 'none' }}>
            <circle r="70" fill="none" stroke={c('plaza-cloud')} strokeWidth="10" opacity="0.75" />
            <circle ref={washArc} r="70" fill="none" stroke={c('plaza-water-deep')} strokeWidth="10" strokeLinecap="round" transform="rotate(-90)" />
          </g>
        </g>

      </svg>

      {/* Outside the aiming window (under the buddy column) the plaza fades, so the buddy and buttons read clearly. */}
      <div className={styles.veil} style={short ? { left: winX1, right: 0 } : { left: 0, width: winX0 }} data-side={short ? 'right' : 'left'} aria-hidden="true" />

      {/* In front: mud in the air, the stream, the crosshair, the cart and the blaster. */}
      <svg viewBox={`0 ${view.y0} ${unitsW} ${view.h}`} className={styles.svg} aria-hidden="true">
        {/* Mud flying at the Student. */}
        <g ref={mudRef} style={{ display: 'none' }}>
          <circle r="18" fill={c('plaza-mud-ball')} stroke={INK} strokeWidth="3" />
          <circle cx="-5" cy="-5" r="5" fill={c('plaza-mud-light')} />
        </g>

        {/* The stream and the crosshair. */}
        <g ref={streamRef} style={{ display: 'none' }} fill="none" strokeLinecap="round">
          <path ref={(el) => void (streamPaths.current[0] = el)} stroke={c('plaza-water-deep')} strokeWidth="20" opacity="0.55" />
          <path ref={(el) => void (streamPaths.current[1] = el)} stroke={c('plaza-water-light')} strokeWidth="9" />
          <path ref={(el) => void (streamPaths.current[2] = el)} stroke={c('plaza-cloud')} strokeWidth="3" strokeDasharray="6 22" className={calm ? undefined : styles.flow} />
          <g data-splash="">
            {[0, 1, 2, 3, 4, 5].map((j) => (
              <circle key={j} cx={Math.cos(j * 1.1) * (24 + j * 5)} cy={Math.sin(j * 1.1) * (18 + j * 3)} r={5 - j * 0.5} fill={c('plaza-water-light')} stroke={c('plaza-water-deep')} strokeWidth="1.5" />
            ))}
          </g>
        </g>
        <g ref={crossRef} stroke={c('plaza-cloud')} strokeLinecap="round">
          <circle r="26" fill="none" strokeWidth="8" opacity="0.5" stroke={c('plaza-water-deep')} />
          <circle r="26" fill="none" strokeWidth="4" />
          <path d="M0 -40 v12 M0 40 v-12 M-40 0 h12 M40 0 h-12" strokeWidth="5" />
          <circle r="4" fill={c('plaza-water-deep')} stroke="none" />
        </g>

        {/* The cart the Student ducks behind, and the bucket. */}
        <g ref={cartRef} transform="translate(0 320)">
          <rect x="-10" y={bottom - (short ? 170 : 240)} width={unitsW + 20} height="400" fill={c('plaza-wood')} stroke={INK} strokeWidth="4" />
          {Array.from({ length: 6 }, (_, j) => (
            <path key={j} d={`M0 ${bottom - (short ? 140 : 210) + j * 46} H${unitsW}`} stroke={c('plaza-post')} strokeWidth="4" />
          ))}
          <rect x="-10" y={bottom - (short ? 184 : 254)} width={unitsW + 20} height="26" rx="8" fill={c('plaza-wood-light')} stroke={INK} strokeWidth="4" />
          <g transform={`translate(${centerU - 260} ${bottom - (short ? 70 : 110)})`} opacity="0.85">
            {[0, 1, 2, 3, 4].map((j) => (
              <ellipse key={j} rx="12" ry="24" fill={c('plaza-flag2')} transform={`rotate(${j * 72}) translate(0 -22)`} />
            ))}
            <circle r="12" fill={c('plaza-flag1')} />
          </g>
          <g transform={`translate(${grip.x - 40} ${bottom - (short ? 50 : 80)})`} strokeLinejoin="round">
            <path d="M-70 -70 L-56 40 H56 L70 -70 Z" fill={c('plaza-bucket')} stroke={INK} strokeWidth="3.5" />
            <ellipse cy="-70" rx="70" ry="18" fill={c('plaza-bucket-rim')} stroke={INK} strokeWidth="3.5" />
            <ellipse cy="-68" rx="60" ry="13" fill={c('plaza-water-light')} />
            <path d="M-70 -66 C-60 -150 60 -150 70 -66" stroke={c('plaza-handle')} strokeWidth="6" fill="none" />
          </g>
        </g>

        <g ref={blasterRef}>
          <Blaster sleeve={sleeve} skin={skin} tankRef={tankRef} />
        </g>
      </svg>

      {/* Mud on the screen after a splat. */}
      {v.splat > 0 && (
        <div key={v.splat} className={styles.splats} data-still={demo === 'splat' || calm || undefined} aria-hidden="true">
          <svg viewBox="0 0 1000 600" preserveAspectRatio="none">
            {[
              [short ? 180 : 470, 170, 1.3],
              [short ? 640 : 820, 360, 1],
              [short ? 420 : 660, 110, 0.6],
            ].map(([x, y, s], j) => (
              <g key={j} transform={`translate(${x} ${y}) scale(${s})`} fill={c('plaza-mud-ball')} opacity="0.92">
                <path d="M0 -70 C40 -72 30 -40 64 -38 C96 -36 80 0 70 18 C60 40 90 60 60 76 C30 92 10 64 -14 78 C-44 96 -60 60 -78 44 C-100 24 -70 4 -82 -20 C-94 -50 -40 -68 0 -70 Z" />
                <circle cx="96" cy="-20" r="10" />
                <circle cx="-100" cy="60" r="8" />
                <path d="M20 70 q4 40 -4 70 q-6 6 -10 0 q-4 -30 2 -70 Z" />
                <ellipse cx="-20" cy="-30" rx="18" ry="10" fill={c('plaza-mud-light')} opacity="0.7" />
              </g>
            ))}
          </svg>
        </div>
      )}

      {/* The question card and the HUD, over the top of the window. */}
      <div className={styles.topCol} style={short ? { left: 8, width: w - 16 } : { left: winX0, width: winX1 - winX0 - 24 }} data-short={short || undefined}>
      <div
        className={styles.card}
        data-short={short || undefined}
        data-long-prompt={isLongPrompt(q.card.prompt) ? '1' : undefined}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className={styles.head}>
          <span className={styles.num} aria-hidden="true">
            {number}
          </span>
          <span className={styles.ask}>Wash the mud blob with the right answer</span>
          {q.removed && (
            <span className={styles.helped}>
              <PawPrint size={14} strokeWidth={2.6} fill="currentColor" aria-hidden="true" /> {buddyName} helped
            </span>
          )}
          <span className={styles.from}>
            From {teacher} · {subject}
          </span>
        </div>
        <h1 className={styles.prompt}>
          <span className={`${styles.num} ${styles.shortNum}`} aria-hidden="true">
            {number}
          </span>
          {q.card.prompt}
        </h1>
        {/* The answers for screen readers (the signs are drawn). */}
        <ol className="visually-hidden">
          {q.choices.map((ch, i) => (
            <li key={i}>
              {LETTERS[i]}: {ch}
            </li>
          ))}
        </ol>
      </div>

      {/* HUD: hearts, points, compass, water. */}
      <div className={styles.hud} data-short={short || undefined} onPointerDown={(e) => e.stopPropagation()}>
        <span className={styles.chip} aria-label={`${v.hearts} hearts`}>
          {[0, 1, 2].map((j) => (
            <Heart key={j} size={short ? 17 : 21} strokeWidth={2.6} className={j < v.hearts ? styles.heartOn : styles.heartOff} />
          ))}
        </span>
        <span className={styles.chip}>{points} splash</span>
        <span className={styles.compass} aria-hidden="true">
          <span className={styles.window} />
          {plaza0.blobs.map((_, i) => (
            <span key={i} ref={(el) => void (dotRefs.current[i] = el)} className={styles.dot} data-off={i === removedIndex || undefined} style={{ background: c(LETTER_COLORS[i]) }}>
              {LETTERS[i]}
            </span>
          ))}
        </span>
        <span className={styles.tank}>
          <span ref={waterRef} className={styles.tankFill} />
          <span className={styles.tankText}>Water</span>
        </span>
      </div>
      {hint && short && (
        <span className={styles.hint} data-tone={hint.tone}>
          {hint.text}
        </span>
      )}
      </div>

      {/* Blobs off to the side. */}
      {!answered &&
        (['left', 'right'] as const).map((side) =>
          v[side].length > 0 ? (
            <span key={side} className={styles.edge} data-side={side} style={side === 'left' ? { left: winX0 + 10 } : { right: w - winX1 + 10 }}>
              {side === 'left' && <span className={styles.chev}>‹</span>}
              {v[side].map((i) => (
                <span key={i} className={styles.edgeDot} style={{ background: c(LETTER_COLORS[i]) }}>
                  {LETTERS[i]}
                </span>
              ))}
              {side === 'right' && <span className={styles.chev}>›</span>}
            </span>
          ) : null,
        )}

      {hint && !short && (
        <span className={styles.hint} data-tone={hint.tone} style={{ left: (winX0 + winX1) / 2 }}>
          {hint.text}
        </span>
      )}

      {touch && (
        <>
          <div className={styles.buttons} data-short={short || undefined} style={short ? { left: winX1 + 8 } : { right: w - winX1 + 12 }}>
            <button
              type="button"
              className={styles.btn}
              data-on={pressed.duckBtn || v.ducked || undefined}
              onPointerDown={(e) => press('duckBtn', true, e)}
              onPointerUp={(e) => press('duckBtn', false, e)}
              onPointerCancel={(e) => press('duckBtn', false, e)}
              onLostPointerCapture={(e) => press('duckBtn', false, e)}
              disabled={answered}
            >
              Duck
            </button>
            <button
              type="button"
              className={styles.btn}
              data-kind="spray"
              data-on={pressed.sprayBtn || v.spraying || undefined}
              onPointerDown={(e) => press('sprayBtn', true, e)}
              onPointerUp={(e) => press('sprayBtn', false, e)}
              onPointerCancel={(e) => press('sprayBtn', false, e)}
              onLostPointerCapture={(e) => press('sprayBtn', false, e)}
              disabled={answered}
            >
              Spray
            </button>
          </div>
        </>
      )}
    </div>
  )
}

/** A steady pseudo-random (dev states look the same every time). */
function steady(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}
