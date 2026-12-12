import { useEffect, useRef } from 'react'
import { SPACE_VIDEO } from '../spaceAssets'
import styles from '../SpaceCutscene.module.css'

export interface OpeningVideoSceneProps {
  started: boolean
  paused: boolean
  soundEnabled: boolean
  replayToken: number
  onEnded: () => void
  onTimeUpdate?: (sec: number, durationSec: number) => void
}

/**
 * Scene 1 — Opening Video (FIRST.mp4) in full 16:9 presentation.
 * Audio stays muted until the user explicitly enables sound.
 */
export function OpeningVideoScene({
  started,
  paused,
  soundEnabled,
  replayToken,
  onEnded,
  onTimeUpdate,
}: OpeningVideoSceneProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const endedRef = useRef(false)
  const onEndedRef = useRef(onEnded)
  const onTimeRef = useRef(onTimeUpdate)

  useEffect(() => {
    onEndedRef.current = onEnded
    onTimeRef.current = onTimeUpdate
  })

  // Keep muted state aligned cleanly with user's Sound toggle
  useEffect(() => {
    const vid = videoRef.current
    if (!vid) return
    vid.muted = !soundEnabled
  }, [soundEnabled])

  // Restart video cleanly when replayToken increments or upon initial start
  useEffect(() => {
    const vid = videoRef.current
    if (!vid) return
    endedRef.current = false
    vid.currentTime = 0
    if (started && !paused) {
      vid.play().catch(() => {
        // Fallback if muted/autoplay policy blocks play
        vid.muted = true
        vid.play().catch(() => undefined)
      })
    } else {
      vid.pause()
    }
  }, [started, replayToken]) // eslint-disable-line react-hooks/exhaustive-deps

  // Sync play/pause controls
  useEffect(() => {
    const vid = videoRef.current
    if (!vid || !started) return
    if (paused) vid.pause()
    else vid.play().catch(() => undefined)
  }, [paused, started])

  return (
    <div className={styles.videoLayer}>
      <video
        ref={videoRef}
        src={SPACE_VIDEO.opening}
        className={styles.openingVideo}
        playsInline
        preload="auto"
        muted={!soundEnabled}
        onTimeUpdate={(e) => {
          const v = e.currentTarget
          onTimeRef.current?.(v.currentTime, Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 10)
        }}
        onEnded={() => {
          if (endedRef.current) return
          endedRef.current = true
          onEndedRef.current()
        }}
        onError={() => {
          // Never stall the story if a headless environment cannot decode MP4
          window.setTimeout(() => {
            if (!endedRef.current) {
              endedRef.current = true
              onEndedRef.current()
            }
          }, 1200)
        }}
      />
    </div>
  )
}
