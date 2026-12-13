import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { FluentEmoji } from '../../../components/FluentEmoji/FluentEmoji'
import { fluentEmojiUrl } from '../../../components/FluentEmoji/fluentEmojiMap'
import { Confetti } from '../../../games/Confetti'
import { WHEEL_COLORS } from '../game/drawRoom'
import type { Mission, WheelPrize } from '../lobbyData'
import { starsText } from '../prizeWheel'
import { BigIcon, CardButton, LobbyCard } from './LobbyCard'
import styles from './ui.module.css'

export type WheelState = 'locked' | 'ready' | 'used'

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`
const SPIN_MS = 3600
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** How long the confetti falls after a win (ms). */
const CONFETTI_MS = 4500

/**
 * The Prize Wheel on the Quiz Stage. One spin a day, earned by finishing
 * Ollie's mission. The server picks the slice (0 to 3 stars) and saves the
 * stars; the wheel only turns to it. Spins are never bought. Stars won get
 * confetti; the one 0 slice gets a kind word instead.
 */
export function PrizeWheelCard({
  state,
  prizes,
  mission,
  lastPrize,
  lessMotion,
  onSpin,
  onSpinStart,
  onWin,
  onMission,
  onClose,
}: {
  state: WheelState
  prizes: WheelPrize[]
  mission: Mission
  /** What today's spin gave (state 'used'). */
  lastPrize: WheelPrize | null
  lessMotion: boolean
  /** Asks the server for today's spin: the slice, and show() to put the new stars on screen. Throws on failure. */
  onSpin: () => Promise<{ slice: number; show: () => void }>
  onSpinStart: () => void
  onWin: (prize: WheelPrize) => void
  onMission: () => void
  onClose: () => void
}) {
  const [turn, setTurn] = useState(0)
  const [phase, setPhase] = useState<'idle' | 'asking' | 'spinning' | 'won'>('idle')
  const [won, setWon] = useState<WheelPrize | null>(null)
  const [failed, setFailed] = useState(false)
  const [confetti, setConfetti] = useState(false)
  const timer = useRef(0)
  const confettiTimer = useRef(0)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      window.clearTimeout(timer.current)
      window.clearTimeout(confettiTimer.current)
    }
  }, [])

  const n = prizes.length
  const slice = 360 / n
  const fast = lessMotion || reducedMotion()
  const ms = fast ? 600 : SPIN_MS

  const spin = async () => {
    if (phase !== 'idle') return
    setPhase('asking')
    setFailed(false)
    let answer: { slice: number; show: () => void }
    try {
      answer = await onSpin()
    } catch {
      // Nothing was spun: the spin is still waiting.
      if (alive.current) {
        setFailed(true)
        setPhase('idle')
      }
      return
    }
    if (!alive.current) return
    const i = answer.slice
    const prize = prizes[i] ?? { icon: '⭐', stars: 0 }
    // Bring the middle of slice i under the pointer at the top, after a few full turns.
    setTurn(360 * (fast ? 1 : 6) + (360 - (i * slice + slice / 2)))
    setPhase('spinning')
    onSpinStart()
    timer.current = window.setTimeout(() => {
      setWon(prize)
      setPhase('won')
      answer.show()
      onWin(prize)
      if (prize.stars > 0 && !fast) {
        setConfetti(true)
        confettiTimer.current = window.setTimeout(() => setConfetti(false), CONFETTI_MS)
      }
    }, ms + 150)
  }

  const wheel = (
    <div className={styles.wheelBox}>
      <svg
        viewBox="-110 -110 220 220"
        className={styles.wheelSvg}
        style={{ transform: `rotate(${turn}deg)`, transitionDuration: `${ms}ms` } as CSSProperties}
        aria-hidden="true"
      >
        <circle r="106" fill="#ffc94d" stroke="#7a4a2c" strokeWidth="5" />
        {prizes.map((p, i) => {
          const a0 = ((i * slice - 90) * Math.PI) / 180
          const a1 = (((i + 1) * slice - 90) * Math.PI) / 180
          const r = 96
          const mid = i * slice + slice / 2
          return (
            <g key={i}>
              <path
                d={`M0 0L${Math.cos(a0) * r} ${Math.sin(a0) * r}A${r} ${r} 0 0 1 ${Math.cos(a1) * r} ${Math.sin(a1) * r}Z`}
                fill={hex(WHEEL_COLORS[i % WHEEL_COLORS.length])}
                stroke="#7a4a2c"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <g transform={`rotate(${mid}) translate(0 -64)`}>
                <image
                  href={fluentEmojiUrl(p.icon) ?? undefined}
                  x={-11}
                  y={-19}
                  width={22}
                  height={22}
                />
                <text textAnchor="middle" fontSize="19" fontWeight="700" y="22" fill="#4a2c17">
                  {p.stars ? `+${p.stars}` : '0'}
                </text>
              </g>
            </g>
          )
        })}
        <circle r="16" fill="#fff3d6" stroke="#7a4a2c" strokeWidth="4" />
      </svg>
      <span className={styles.wheelPointer} aria-hidden="true" />
    </div>
  )

  if (state === 'locked') {
    return (
      <LobbyCard label="Prize Wheel" onClose={onClose}>
        <div className={styles.wheelLayout}>
          {wheel}
          <div className={styles.wheelText}>
            <h2 className={styles.cardTitle}>Prize Wheel</h2>
            <p className={styles.sub}>Finish today's mission from Ollie to earn a free spin. Spin to win up to 3 stars!</p>
            {mission.state === 'none' ? (
              <p className={styles.sub}>There is no mission right now.</p>
            ) : (
              <p className={styles.sub}>
                <b>
                  {mission.done.length} of {mission.games.length} mission games
                </b>{' '}
                done
              </p>
            )}
            <div className={styles.acts}>
              <CardButton onClick={onClose}>Later</CardButton>
              <CardButton color="orange" primary onClick={onMission}>
                Go to mission
              </CardButton>
            </div>
          </div>
        </div>
      </LobbyCard>
    )
  }

  if (state === 'used' && phase === 'idle') {
    return (
      <LobbyCard label="Prize Wheel" onClose={onClose}>
        <BigIcon icon="wheel" tint="--color-tint-lavender" />
        <h2 className={styles.cardTitle}>See you tomorrow!</h2>
        <p className={styles.sub}>
          {lastPrize ? (
            <>
              {lastPrize.stars ? (
                <>
                  Today you won{' '}
                  <b>
                    <FluentEmoji emoji={lastPrize.icon} /> {starsText(lastPrize.stars)}
                  </b>
                  .
                </>
              ) : (
                <>No stars today, but you finished your mission!</>
              )}{' '}
            </>
          ) : null}
          Finish tomorrow's mission for another spin.
        </p>
        <div className={styles.acts}>
          <CardButton color="orange" primary onClick={onClose}>
            OK
          </CardButton>
        </div>
      </LobbyCard>
    )
  }

  return (
    <LobbyCard
      label="Prize Wheel"
      onClose={phase === 'asking' || phase === 'spinning' ? () => {} : onClose}
      behind={confetti ? <Confetti /> : null}
    >
      <div className={styles.wheelLayout}>
        {wheel}
        <div className={styles.wheelText}>
          {phase === 'won' && won && won.stars > 0 ? (
            <>
              <h2 className={`${styles.cardTitle} ${styles.prizePop}`}>
                <FluentEmoji emoji={won.icon} /> You won {starsText(won.stars)}!
              </h2>
              <p className={styles.sub}>They're saved to your stars. Spend them in the Star Shop in My Room!</p>
              <div className={styles.acts}>
                <CardButton color="orange" primary onClick={onClose}>
                  Yay!
                </CardButton>
              </div>
            </>
          ) : phase === 'won' && won ? (
            <>
              <h2 className={`${styles.cardTitle} ${styles.prizePop}`}>
                <FluentEmoji emoji={won.icon} /> Aww, no stars!
              </h2>
              <p className={styles.sub}>You still did great on your mission. Spin again after tomorrow's mission!</p>
              <div className={styles.acts}>
                <CardButton color="orange" primary onClick={onClose}>
                  OK
                </CardButton>
              </div>
            </>
          ) : (
            <>
              <h2 className={styles.cardTitle}>{failed ? 'Oops! Try again.' : 'You earned a spin!'}</h2>
              <p className={styles.sub}>
                {failed
                  ? 'Check your internet. Your spin is still waiting.'
                  : "Great job on today's mission. Spin to win up to 3 stars!"}
              </p>
              <div className={styles.acts}>
                <CardButton color="orange" primary onClick={() => void spin()}>
                  {phase === 'asking' || phase === 'spinning' ? 'Spinning…' : failed ? 'Try again' : 'Spin!'}
                </CardButton>
              </div>
            </>
          )}
        </div>
      </div>
    </LobbyCard>
  )
}
