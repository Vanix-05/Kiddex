import { useCallback, useEffect, useRef, useState } from 'react'

export interface NarratorOptions {
  /** Must remain false until the user enables sound (no auto-play audio). */
  soundEnabled: boolean
  paused: boolean
  /** True only for scenes that use spoken narration (Scenes 2–7). */
  active: boolean
  stepId: string
  text: string
  audioUrl?: string
  /** Fired if speech/audio finishes naturally while sound is on and active. */
  onSpeechComplete?: () => void
}

export interface NarratorHandle {
  /** True while either an HTMLAudio clip or browser speechSynthesis is actively speaking. */
  speaking: boolean
  supported: boolean
  stop: () => void
}

function pickFriendlyVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null
  const voices = window.speechSynthesis.getVoices()
  if (!voices.length) return null
  return (
    voices.find((v) => /en[-_]/i.test(v.lang) && /natural|google|aria|jenny|zira|samantha/i.test(v.name)) ??
    voices.find((v) => /^en/i.test(v.lang)) ??
    voices[0]
  )
}

function haltExternalSpeech(audioRef: { current: HTMLAudioElement | null }) {
  if (audioRef.current) {
    audioRef.current.pause()
    audioRef.current.currentTime = 0
    audioRef.current = null
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
}

/**
 * Coordinates editable voice narration (recorded `audioUrl` if provided later,
 * falling back to Web Speech API) with Pause, Resume, Mute, and Step changes.
 */
export function useNarrator({
  soundEnabled,
  paused,
  active,
  stepId,
  text,
  audioUrl,
  onSpeechComplete,
}: NarratorOptions): NarratorHandle {
  const [speakingKey, setSpeakingKey] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const doneRef = useRef(onSpeechComplete)
  useEffect(() => {
    doneRef.current = onSpeechComplete
  })

  const supported = typeof window !== 'undefined' && ('speechSynthesis' in window || !!audioUrl)
  const currentKey = `${stepId}:${text}`

  const stop = useCallback(() => {
    haltExternalSpeech(audioRef)
    setSpeakingKey(null)
  }, [])

  useEffect(() => {
    haltExternalSpeech(audioRef)
    if (!active || !soundEnabled || !text.trim()) return

    let cancelled = false

    if (audioUrl) {
      const audio = new Audio(audioUrl)
      audioRef.current = audio
      audio.onplay = () => !cancelled && setSpeakingKey(currentKey)
      audio.onended = () => {
        if (cancelled) return
        setSpeakingKey(null)
        doneRef.current?.()
      }
      audio.onerror = () => !cancelled && setSpeakingKey(null)
      if (!paused) {
        audio.play().catch(() => !cancelled && setSpeakingKey(null))
      }
      return () => {
        cancelled = true
        haltExternalSpeech(audioRef)
      }
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined') {
      const utter = new SpeechSynthesisUtterance(text)
      const voice = pickFriendlyVoice()
      if (voice) utter.voice = voice
      utter.rate = 0.96
      utter.pitch = 1.06
      utter.onstart = () => !cancelled && setSpeakingKey(currentKey)
      utter.onend = () => {
        if (cancelled) return
        setSpeakingKey(null)
        doneRef.current?.()
      }
      utter.onerror = () => !cancelled && setSpeakingKey(null)

      window.speechSynthesis.speak(utter)
      if (paused) window.speechSynthesis.pause()
      return () => {
        cancelled = true
        haltExternalSpeech(audioRef)
      }
    }

    return () => {
      cancelled = true
      haltExternalSpeech(audioRef)
    }
  }, [active, audioUrl, currentKey, paused, soundEnabled, text])

  useEffect(() => {
    if (!active || !soundEnabled) return
    if (audioRef.current) {
      if (paused) audioRef.current.pause()
      else audioRef.current.play().catch(() => undefined)
      return
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      if (paused) window.speechSynthesis.pause()
      else window.speechSynthesis.resume()
    }
  }, [active, paused, soundEnabled])

  return {
    speaking: active && soundEnabled && !paused && speakingKey === currentKey,
    supported,
    stop,
  }
}
