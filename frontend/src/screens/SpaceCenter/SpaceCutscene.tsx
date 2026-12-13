import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  FastForward,
  Gamepad2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { fitStage } from '../../components/StoryBook/fitStage'
import { onViewportChange } from '../../hooks/viewportChange'
import { preloadSpaceCenterAssets } from './spaceAssets'
import { SPACE_STAGE_H, SPACE_STAGE_W, SPACE_STORY_STEPS, type StoryStep } from './spaceStory'
import { useNarrator } from './useNarrator'
import { GuidePair } from './scenes/GuidePair'
import { OpeningVideoScene } from './scenes/OpeningVideoScene'
import { MilkyWayScene, type MilkyWayPhase } from './scenes/MilkyWayScene'
import { SolarSystemScene, type SolarMode } from './scenes/SolarSystemScene'
import styles from './SpaceCutscene.module.css'

export interface SpaceCutsceneProps {
  /** Leave back to Rene Island map. */
  onLeave: () => void
  /** Transition from Part A cutscene directly into the physical Space Center Museum. */
  onEnterMuseum?: () => void
  /** Launch the next learning activity after the final Solar System scene. */
  onNextActivity?: () => void
  /** Skip preload wait for deterministic unit tests or SSR preview. */
  skipPreload?: boolean
  /** Start directly in playing state (useful for headless dev screenshots/tests). */
  autoStart?: boolean
}

const STAGE_VIEW = { x: 0, y: 0, w: SPACE_STAGE_W, h: SPACE_STAGE_H }

function milkyWayPhaseFor(step: StoryStep): MilkyWayPhase {
  if (step.id === 'discovering-milky-way') return 'discovering'
  if (step.id === 'finding-solar-system') return 'finding-solar-system'
  return 'entering'
}

function solarModeFor(step: StoryStep, planetIndex: number): SolarMode {
  if (step.id === 'solar-system-history') return { kind: 'history' }
  if (step.id.startsWith('planet-') && 'celestial' in step) {
    return { kind: 'planet', celestial: step.celestial, index: planetIndex }
  }
  return { kind: 'complete' }
}

/**
 * Interactive 16:9 layered paper-cut cutscene for the KIDDEX Space Center.
 * Coordinates Scene 1 (`FIRST.mp4`), Scenes 2-4 (Milky Way + Orion Arm zoom),
 * Scene 5 (Solar System formation), Scene 6 (Sun + 8 planets in exact order),
 * and Scene 7 (Complete Solar System) with smooth crossfades, continuous guide
 * persistence, and non-snapping camera motion across every transition.
 */
export function SpaceCutscene({
  onLeave,
  onEnterMuseum,
  onNextActivity,
  skipPreload = false,
  autoStart = false,
}: SpaceCutsceneProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const sceneSlotRef = useRef<HTMLDivElement>(null)

  const [ready, setReady] = useState(skipPreload)
  const [started, setStarted] = useState(autoStart)
  const [paused, setPaused] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)
  const [replayToken, setReplayToken] = useState(0)
  const [finished, setFinished] = useState(false)

  const [lessMotion] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  )

  const step = SPACE_STORY_STEPS[stepIndex] ?? SPACE_STORY_STEPS[0]
  const planetStartIdx = SPACE_STORY_STEPS.findIndex((s) => s.id.startsWith('planet-'))
  const planetOrderIdx = stepIndex - planetStartIdx

  // Fit 1360x765 (16:9) stage smoothly to any desktop or landscape phone viewport
  useLayoutEffect(() => {
    const applyFit = () => {
      const vp = viewportRef.current
      const stage = stageRef.current
      if (!vp || !stage) return
      stage.style.transform = fitStage(vp.clientWidth, vp.clientHeight, STAGE_VIEW)
    }
    applyFit()
    return onViewportChange(applyFit)
  }, [])

  // Preload all PNGs, JPEGs, and FIRST.mp4 metadata before enabling Start
  useEffect(() => {
    if (skipPreload) return
    let active = true
    preloadSpaceCenterAssets().finally(() => {
      if (active) setReady(true)
    })
    return () => {
      active = false
    }
  }, [skipPreload])

  const advanceStep = useCallback(() => {
    setStepIndex((idx) => {
      if (idx + 1 >= SPACE_STORY_STEPS.length) {
        setFinished(true)
        return idx
      }
      return idx + 1
    })
  }, [])

  const prevRendererRef = useRef<StoryStep['renderer']>(step.renderer)

  // Seamless handoffs: gentle 0 -> 1 fade out of video/milky-way, zero dark dip on Scene 4 -> Scene 5
  useEffect(() => {
    const prev = prevRendererRef.current
    prevRendererRef.current = step.renderer
    const slot = sceneSlotRef.current
    if (!slot || lessMotion || !started || prev === step.renderer) return
    if (prev === 'milky-way' && step.renderer === 'solar-system') {
      gsap.set(slot, { opacity: 1 })
      return
    }
    const tw = gsap.fromTo(
      slot,
      { opacity: 0 },
      { opacity: 1, duration: 0.85, ease: 'sine.inOut' },
    )
    return () => {
      tw.kill()
    }
  }, [step.renderer, lessMotion, started])

  // Synchronized browser voice narrator for Scenes 2–7 (no audio before user enables sound)
  const narrator = useNarrator({
    soundEnabled,
    paused,
    active: started && !finished && step.renderer !== 'video',
    stepId: `${step.id}-${replayToken}`,
    text: step.narration,
    audioUrl: 'audioUrl' in step ? step.audioUrl : undefined,
  })

  // Master GSAP timer progression for Scenes 2–7
  useEffect(() => {
    if (!started || finished || paused || step.renderer === 'video') return
    const timerCall = gsap.delayedCall(step.durationSec, () => {
      advanceStep()
    })
    return () => {
      timerCall.kill()
    }
  }, [advanceStep, finished, paused, replayToken, started, step.durationSec, step.id, step.renderer])

  const handleStart = useCallback((withSound: boolean) => {
    setSoundEnabled(withSound)
    setFinished(false)
    setPaused(false)
    setStepIndex(0)
    setReplayToken((n) => n + 1)
    setStarted(true)
  }, [])

  const handleReplayScene = useCallback(() => {
    setFinished(false)
    setPaused(false)
    setReplayToken((n) => n + 1)
    setStarted(true)
  }, [])

  const handleReplayAll = useCallback(() => {
    setFinished(false)
    setPaused(false)
    setStepIndex(0)
    setReplayToken((n) => n + 1)
    setStarted(true)
  }, [])

  const handleSkip = useCallback(() => {
    narrator.stop()
    if (step.renderer === 'video') {
      setStepIndex(1)
      setReplayToken((n) => n + 1)
      return
    }
    setFinished(true)
  }, [narrator, step.renderer])

  const jumpTo = useCallback(
    (idx: number) => {
      narrator.stop()
      setFinished(false)
      setStepIndex(Math.max(0, Math.min(SPACE_STORY_STEPS.length - 1, idx)))
      setReplayToken((n) => n + 1)
      setStarted(true)
    },
    [narrator],
  )

  return (
    <main className={styles.backdrop} aria-label="KIDDEX Space Center Interactive Storybook">
      <div ref={viewportRef} className={styles.stageViewport}>
        <div ref={stageRef} className={styles.stage}>
          {/* Active 16:9 Scene Content */}
          <div ref={sceneSlotRef} className={styles.sceneSlot}>
            {step.renderer === 'video' ? (
              <OpeningVideoScene
                started={started && !finished}
                paused={paused}
                soundEnabled={soundEnabled}
                replayToken={replayToken}
                onEnded={() => setStepIndex(1)}
              />
            ) : step.renderer === 'milky-way' ? (
              <MilkyWayScene
                phase={milkyWayPhaseFor(step)}
                paused={!started || paused || finished}
                lessMotion={lessMotion}
                replayToken={replayToken}
              />
            ) : (
              <SolarSystemScene
                mode={solarModeFor(step, planetOrderIdx)}
                paused={!started || paused || finished}
                lessMotion={lessMotion}
                replayToken={replayToken}
              />
            )}
          </div>

          {/* Continuous Astronaut & Kitty guides across Scenes 2–7 (zero unmount flicker) */}
          {step.renderer !== 'video' && (
            <GuidePair
              enterKey="space-guides"
              speaking={narrator.speaking}
              paused={!started || paused || finished}
              lessMotion={lessMotion}
              compact={step.id.startsWith('planet-')}
            />
          )}

          {/* Top Bar: Island Back, Chapter Pill, Sound Toggle & Skip */}
          <header className={styles.hudTop}>
            <div className={styles.hudGroup}>
              <button type="button" className={styles.pillBtn} onClick={onLeave}>
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Island</span>
              </button>
              <span className={styles.chapterBadge}>{step.chapter}</span>
            </div>

            <div className={styles.hudGroup}>
              <button
                type="button"
                className={`${styles.pillBtn} ${soundEnabled ? styles.pillBtnSoundOn : ''}`}
                onClick={() => setSoundEnabled((s) => !s)}
                aria-pressed={soundEnabled}
                aria-label={soundEnabled ? 'Mute sound and narration' : 'Enable sound and narration'}
              >
                {soundEnabled ? <Volume2 size={17} aria-hidden="true" /> : <VolumeX size={17} aria-hidden="true" />}
                <span>{soundEnabled ? 'Sound On' : 'Sound Off'}</span>
              </button>

              {started && !finished && (
                <button type="button" className={styles.pillBtn} onClick={handleSkip}>
                  <FastForward size={16} aria-hidden="true" />
                  <span>{step.renderer === 'video' ? 'Skip Intro' : 'Skip'}</span>
                </button>
              )}
            </div>
          </header>

          {/* Synchronized Subtitles & Playback Controls */}
          {started && !finished && (
            <footer className={styles.hudBottom}>
              <div className={styles.subtitleCard} role="status" aria-live="polite">
                <span className={styles.subtitleSpeaker}>
                  <Sparkles size={13} aria-hidden="true" />
                  Astronaut Guide
                </span>
                <span className={styles.subtitleText}>{step.narration}</span>
              </div>

              <div className={styles.controlStrip}>
                <button
                  type="button"
                  className={styles.ctrlBtn}
                  onClick={() => jumpTo(stepIndex - 1)}
                  disabled={stepIndex <= 0}
                  aria-label="Previous scene"
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                  <span>Back</span>
                </button>

                <button
                  type="button"
                  className={styles.ctrlBtn}
                  onClick={() => setPaused((p) => !p)}
                  aria-label={paused ? 'Resume story' : 'Pause story'}
                >
                  {paused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
                  <span>{paused ? 'Resume' : 'Pause'}</span>
                </button>

                <button
                  type="button"
                  className={styles.ctrlBtn}
                  onClick={handleReplayScene}
                  aria-label="Replay current scene"
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>Replay Scene</span>
                </button>

                <div className={styles.progressPips} role="tablist" aria-label="Story chapters">
                  {SPACE_STORY_STEPS.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={idx === stepIndex}
                      aria-label={s.chapter}
                      className={`${styles.pip} ${idx === stepIndex ? styles.pipActive : idx < stepIndex ? styles.pipDone : ''}`}
                      onClick={() => jumpTo(idx)}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  className={styles.ctrlBtn}
                  onClick={() => (stepIndex + 1 >= SPACE_STORY_STEPS.length ? setFinished(true) : jumpTo(stepIndex + 1))}
                  aria-label="Next scene"
                >
                  <span>Next</span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
            </footer>
          )}

          {/* Opening Title Card before starting (prevents unexpected audio autoplay) */}
          {!started && (
            <div className={styles.overlayDim}>
              <div className={styles.storyCard} role="dialog" aria-modal="true" aria-label="Welcome to Space Center">
                <span className={styles.cardTag}>KIDDEX Space Center</span>
                <h1 className={styles.cardTitle}>Journey Through Our Solar System</h1>
                <p className={styles.cardLead}>
                  Join our Astronaut and Kitty inside the Space Observatory for an animated paper-cut tour from the
                  Milky Way all the way to Neptune!
                </p>
                <div className={styles.cardActions}>
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    disabled={!ready}
                    onClick={() => handleStart(true)}
                  >
                    <Volume2 size={18} aria-hidden="true" />
                    <span>{ready ? 'Start With Sound' : 'Preparing Space Center…'}</span>
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    disabled={!ready}
                    onClick={() => handleStart(false)}
                  >
                    <Play size={17} aria-hidden="true" />
                    <span>Start Subtitles Only</span>
                  </button>
                  {onEnterMuseum && (
                    <button type="button" className={styles.secondaryBtn} onClick={onEnterMuseum}>
                      <FastForward size={16} aria-hidden="true" />
                      <span>Enter Museum Now</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Gentle Paper-Cut Ending Transition to Next Learning Activity / Museum */}
          {finished && (
            <div className={styles.overlayDim}>
              <div className={styles.storyCard} role="dialog" aria-modal="true" aria-label="Space Center Complete">
                <span className={styles.cardTag}>Space Tour Complete!</span>
                <h2 className={styles.cardTitle}>Great Exploring, Space Team!</h2>
                <p className={styles.cardLead}>
                  You traveled from the Orion Arm of the Milky Way past the Sun and all eight planets. Ready to walk
                  inside the interactive Space Museum?
                </p>
                <div className={styles.cardActions}>
                  {onEnterMuseum && (
                    <button type="button" className={styles.primaryBtn} onClick={onEnterMuseum} autoFocus>
                      <Sparkles size={18} aria-hidden="true" />
                      <span>Enter Space Museum</span>
                    </button>
                  )}
                  {onNextActivity && (
                    <button type="button" className={styles.primaryBtn} onClick={onNextActivity}>
                      <Gamepad2 size={18} aria-hidden="true" />
                      <span>Practice in All Games</span>
                    </button>
                  )}
                  <button type="button" className={styles.secondaryBtn} onClick={handleReplayAll}>
                    <RotateCcw size={16} aria-hidden="true" />
                    <span>Watch Again</span>
                  </button>
                  <button type="button" className={styles.secondaryBtn} onClick={onLeave}>
                    <ArrowLeft size={16} aria-hidden="true" />
                    <span>Back to Island</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
