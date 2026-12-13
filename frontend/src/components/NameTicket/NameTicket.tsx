import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { characterArt } from '../../assets/art'
import { FluentEmoji, FluentEmojiText } from '../FluentEmoji/FluentEmoji'
import { ApiError } from '../../teacher/api/client'
import { cleanTypedName, MAX_NAME, nameReady, tidyName } from '../../setup/studentName'
import styles from './NameTicket.module.css'

/** How long the green "OK!" stamp shows before the ticket goes away. */
const STAMPED_MS = 1500

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
/** Phones and tablets: no autofocus, so the keyboard doesn't cover the ticket before they look at it. */
const touchFirst = () => window.matchMedia('(pointer: coarse)').matches

type Problem = { kind: 'unkind' | 'shape' | 'network'; text: string } | null

const SHAPE_TEXT = `Please type 2 to ${MAX_NAME} letters.`

/**
 * The boat ticket: the Student types their character's name (a nickname or their
 * full name) and chooses if classmates see it in the Lobby (off at first; the
 * Teacher always sees it). Shown at the end of the Customize Bridge ("first") and,
 * in the Lobby, for a Student with no name yet: an older account, or after the
 * Teacher's Reset name ("again"). The server checks for unkind words.
 */
export function NameTicket({
  mode,
  kidHead,
  buddyHead,
  buddyKind,
  island,
  startName = '',
  startShown = false,
  onSave,
  onDone,
}: {
  mode: 'first' | 'again'
  /** The Student's head (a still KidRig) in the name field. */
  kidHead: ReactNode
  /** The buddy's head beside "With Fox". */
  buddyHead: ReactNode
  /** "Fox" */
  buddyKind: string
  /** Where the boat goes: "Sampaguita Island" */
  island: string
  startName?: string
  startShown?: boolean
  /** Saves on the server. Throws an ApiError (400 NAME_NOT_KIND / BAD_NAME, or no internet). */
  onSave: (name: string, shown: boolean) => Promise<void>
  /** After the stamp: close the ticket and go on. */
  onDone: () => void
}) {
  const [value, setValue] = useState(startName)
  const [shown, setShown] = useState(startShown)
  const [problem, setProblem] = useState<Problem>(null)
  const [saving, setSaving] = useState(false)
  const [stamped, setStamped] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const titleId = useId()
  const hintId = useId()

  useEffect(() => {
    if (!touchFirst()) input.current?.focus()
  }, [])

  useEffect(() => {
    if (!stamped) return
    const done = window.setTimeout(onDone, reducedMotion() ? 600 : STAMPED_MS)
    return () => window.clearTimeout(done)
  }, [stamped, onDone])

  const submit = async (e?: FormEvent) => {
    e?.preventDefault()
    if (saving || stamped) return
    const name = tidyName(value)
    if (!nameReady(name)) {
      setProblem({ kind: 'shape', text: SHAPE_TEXT })
      input.current?.focus()
      return
    }
    setSaving(true)
    setProblem(null)
    try {
      await onSave(name, shown)
      setValue(name)
      setStamped(name)
    } catch (err) {
      const code = err instanceof ApiError ? err.code : ''
      setProblem(
        code === 'NAME_NOT_KIND'
          ? { kind: 'unkind', text: 'That word isn’t kind. Please type another name.' }
          : code === 'BAD_NAME'
            ? { kind: 'shape', text: SHAPE_TEXT }
            : { kind: 'network', text: 'We couldn’t save it. Check the internet and try again.' },
      )
      input.current?.focus()
    } finally {
      setSaving(false)
    }
  }

  const say = stamped
    ? `Nice to meet you, ${stamped}! 🎉`
    : problem?.kind === 'unkind'
      ? 'Hmm, let’s pick a kinder name!'
      : problem
        ? 'Oops! Let’s try that again.'
        : mode === 'first'
          ? 'What’s your name, traveler?'
          : 'Please write your name on your ticket.'

  return (
    <div className={styles.backdrop}>
      <form className={styles.wrap} onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className={styles.ollie}>
          <p className={styles.say} aria-live="polite">
            <FluentEmojiText text={say} />
          </p>
          <img src={characterArt.ollie} alt="" className={styles.owl} draggable={false} />
        </div>

        <div className={stamped ? `${styles.ticket} ${styles.ticketDone}` : styles.ticket}>
          <div className={styles.main}>
            <p className={styles.head}>
              <span id={titleId}>
                <FluentEmoji emoji="sailboat" /> Boat ticket
              </span>
              <small>To {island}</small>
            </p>
            <label className={styles.label} htmlFor={`${titleId}-name`}>
              Passenger name
            </label>
            <div className={problem ? `${styles.field} ${styles.fieldErr}` : styles.field}>
              <span className={styles.kidHead} aria-hidden="true">
                {kidHead}
              </span>
              <input
                ref={input}
                id={`${titleId}-name`}
                value={value}
                placeholder="Type your name"
                maxLength={MAX_NAME}
                aria-invalid={!!problem}
                aria-describedby={hintId}
                readOnly={!!stamped}
                onChange={(e) => {
                  setValue(cleanTypedName(e.target.value))
                  if (problem) setProblem(null)
                }}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="words"
                spellCheck={false}
                enterKeyHint="done"
              />
              <span className={styles.count} aria-hidden="true">
                {value.length}/{MAX_NAME}
              </span>
            </div>
            {problem ? (
              <p id={hintId} className={styles.err} role="alert">
                <FluentEmoji emoji="warning" /> {problem.text}
              </p>
            ) : (
              <p id={hintId} className={styles.hint}>
                Your nickname or your full name
              </p>
            )}
            <div className={styles.bottom}>
              <p className={styles.with}>
                <span className={styles.buddyHead} aria-hidden="true">
                  {buddyHead}
                </span>
                With <strong>{buddyKind}</strong>
              </p>
              <button
                type="button"
                role="switch"
                aria-checked={shown}
                className={styles.switchRow}
                disabled={!!stamped}
                onClick={() => setShown((on) => !on)}
              >
                <span className={shown ? `${styles.switch} ${styles.switchOn}` : styles.switch} aria-hidden="true">
                  <i />
                </span>
                <span>
                  <strong>{shown ? 'Classmates see my name' : 'Name hidden in the Lobby'}</strong>
                  <small>
                    <FluentEmoji emoji="locked" /> Your Teacher always sees it
                  </small>
                </span>
              </button>
            </div>
          </div>

          <div className={styles.stub} aria-hidden="true">
            <span className={styles.admit}>ADMIT 2</span>
            {stamped && (
              <span className={styles.stamp}>
                <span>OK!</span>
                <small>{island.toUpperCase()}</small>
              </span>
            )}
          </div>
        </div>

        <button type="submit" className={styles.go} disabled={saving || !!stamped}>
          {saving ? 'Saving…' : mode === 'first' ? 'Stamp my ticket' : 'Save my name'} <FluentEmoji emoji="sailboat" />
        </button>
      </form>
    </div>
  )
}
