import { useEffect, useRef, useState, type FormEvent, type Ref } from 'react'
import { Megaphone, MessageSquare, Minus, Pin, Send, X } from 'lucide-react'
import { characterArt } from '../../../assets/art'
import { MESSAGE_MAX, messageLength, messageOk, SAY_MS, sendProblem, type LiveNote, type SendResult } from '../live/liveLobby'
import styles from './announce.module.css'

/**
 * The Teacher's messages in the Lobby (only the Teacher can type; Students keep
 * their 5 emote buttons):
 *   - SayBubble: Ollie's speech bubble, for SAY_MS. The game moves it (anchor
 *     "say:teacher"): over Ollie's head, or at the screen's edge with Ollie's face
 *     and an arrow when he is off screen, so everyone in the room sees it.
 *   - PinnedNote: one note that stays until the Teacher removes it (Students who
 *     come in later see it too). Students can make it small, not remove it.
 *   - TalkButton + TalkPanel: the Teacher types a message, Say it or Pin it.
 */

/** Ollie's speech bubble with the Teacher's words. Calls onDone when its time is up. */
export function SayBubble({ words, anchorRef, onDone }: { words: LiveNote; anchorRef: Ref<HTMLDivElement>; onDone: () => void }) {
  const doneRef = useRef(onDone)
  useEffect(() => {
    doneRef.current = onDone
  }, [onDone])
  useEffect(() => {
    const timer = window.setTimeout(() => doneRef.current(), SAY_MS)
    return () => window.clearTimeout(timer)
  }, [])
  return (
    <div ref={anchorRef} className={styles.say} role="status" style={{ ['--say-ms' as string]: `${SAY_MS}ms` }}>
      <span className={styles.sayFace} aria-hidden="true">
        <img src={characterArt.ollie} alt="" draggable={false} />
        <span className={styles.sayPoint} />
      </span>
      <span className={styles.sayBody}>
        <span className={styles.label}>
          <MessageSquare size={16} strokeWidth={2.6} aria-hidden="true" /> {words.name} says
        </span>
        <span className={styles.sayText}>{words.text}</span>
      </span>
      <span className={styles.timer} aria-hidden="true">
        <i />
      </span>
    </div>
  )
}

/**
 * The pinned note. `onRemove`: the Teacher's view (Remove for everyone);
 * without it (Students) the note can only be made small and opened again.
 */
export function PinnedNote({ note, viewer, onRemove }: { note: LiveNote; viewer: boolean; onRemove?: () => Promise<SendResult> }) {
  const [small, setSmall] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  // A new note opens again, even if the last one was made small.
  const [shownText, setShownText] = useState(note.text)
  if (note.text !== shownText) {
    setShownText(note.text)
    setSmall(false)
    setProblem(null)
  }

  const remove = async () => {
    if (!onRemove || busy) return
    setBusy(true)
    const result = await onRemove()
    setBusy(false)
    if (!result.ok) setProblem(sendProblem(result.reason))
  }

  const where = viewer ? styles.forTeacher : styles.forStudent
  if (small) {
    return (
      <button type="button" className={`${styles.pinSmall} ${where}`} onClick={() => setSmall(false)} aria-label={`Open ${note.name}'s pinned note`}>
        <Pin size={22} strokeWidth={2.6} aria-hidden="true" />
      </button>
    )
  }
  return (
    <section key={note.text} className={`${styles.note} ${where}`} role="status" aria-label={`Pinned by ${note.name}`}>
      <span className={styles.noteIcon} aria-hidden="true">
        <Pin size={26} strokeWidth={2.6} />
      </span>
      <span className={styles.noteBody}>
        <span className={styles.label}>Pinned by {note.name}</span>
        <span className={styles.noteText}>{note.text}</span>
        {problem && <span className={styles.problem}>{problem}</span>}
      </span>
      {onRemove ? (
        <button type="button" className={styles.remove} onClick={remove} disabled={busy} aria-label="Remove the pinned note for everyone">
          <X size={16} strokeWidth={3} aria-hidden="true" />
          <span className={styles.removeText}>Remove</span>
        </button>
      ) : (
        <button type="button" className={styles.fold} onClick={() => setSmall(true)} aria-label="Make the note small">
          <Minus size={20} strokeWidth={3} aria-hidden="true" />
        </button>
      )}
    </section>
  )
}

/** The Teacher's "Talk to class" button (bottom middle). */
export function TalkButton({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" className={styles.talk} onClick={onOpen}>
      <span className={styles.talkIcon} aria-hidden="true">
        <Megaphone size={22} strokeWidth={2.4} />
      </span>
      Talk to class
    </button>
  )
}

type Mode = 'say' | 'pin'

/**
 * The Teacher types a message for everyone in the section: Say it (Ollie's
 * bubble for a few seconds) or Pin it (stays until removed). No ready-made
 * messages: the Teacher writes every one.
 */
export function TalkPanel({
  section,
  hasNote,
  connected,
  onSay,
  onPin,
  onClose,
}: {
  /** e.g. "Grade 4 – Sampaguita" */
  section: string
  /** A note is pinned now (Pin it replaces it). */
  hasNote: boolean
  /** Live (or the dev sample): sending can work. */
  connected: boolean
  onSay: (text: string) => Promise<SendResult>
  onPin: (text: string) => Promise<SendResult>
  onClose: () => void
}) {
  const [mode, setMode] = useState<Mode>('say')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const count = messageLength(text)
  const canSend = connected && !busy && messageOk(text)

  useEffect(() => {
    // Phones: no keyboard until the Teacher taps the box (it would cover the room).
    if (!window.matchMedia('(pointer: coarse)').matches) inputRef.current?.focus()
  }, [])

  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSend) return
    setBusy(true)
    setProblem(null)
    const result = await (mode === 'say' ? onSay(text) : onPin(text))
    setBusy(false)
    if (result.ok) onClose()
    else setProblem(sendProblem(result.reason))
  }

  return (
    <form className={styles.panel} onSubmit={send} aria-label={`Talk to ${section}`} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <button type="button" className={styles.panelClose} onClick={onClose} aria-label="Close">
        <X size={18} strokeWidth={3} aria-hidden="true" />
      </button>
      <h2 className={styles.panelTitle}>
        <Megaphone size={26} strokeWidth={2.4} aria-hidden="true" />
        <span>
          Talk to <b>{section}</b>
        </span>
      </h2>

      <div className={styles.modes} role="radiogroup" aria-label="How to show it">
        <button type="button" role="radio" aria-checked={mode === 'say'} className={styles.mode} onClick={() => setMode('say')}>
          <span className={styles.modeIcon} aria-hidden="true">
            <MessageSquare size={18} strokeWidth={2.6} />
          </span>
          <span>
            Say it<small>Bubble over Ollie, {SAY_MS / 1000} seconds</small>
          </span>
        </button>
        <button type="button" role="radio" aria-checked={mode === 'pin'} className={styles.mode} onClick={() => setMode('pin')}>
          <span className={styles.modeIcon} aria-hidden="true">
            <Pin size={18} strokeWidth={2.6} />
          </span>
          <span>
            Pin it<small>{hasNote ? 'Replaces the pinned note' : 'Stays up until you remove it'}</small>
          </span>
        </button>
      </div>

      <div className={styles.row}>
        <label className={styles.box}>
          <span className={styles.srOnly}>Your message</span>
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setProblem(null)
            }}
            maxLength={MESSAGE_MAX}
            placeholder="Type your message for the class"
            enterKeyHint="send"
            autoComplete="off"
          />
          <span className={`${styles.count} ${count > MESSAGE_MAX ? styles.countOver : ''}`} aria-live="polite">
            {count}/{MESSAGE_MAX}
          </span>
        </label>
        <button type="submit" className={styles.send} disabled={!canSend}>
          <Send size={20} strokeWidth={2.6} aria-hidden="true" /> {busy ? 'Sending…' : 'Send'}
        </button>
      </div>
      <p className={problem ? `${styles.hint} ${styles.problem}` : styles.hint} role={problem ? 'alert' : undefined}>
        {problem ?? (connected ? 'Students in this section see it right away.' : 'Connecting to the classroom…')}
      </p>
    </form>
  )
}
