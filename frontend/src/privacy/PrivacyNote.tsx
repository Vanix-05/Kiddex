import { useEffect, useRef } from 'react'
import { characterArt } from '../assets/art'
import { usePhoneSideways } from '../hooks/usePhoneSideways'
import { PRIVACY_ROWS } from './termsText'
import styles from './PrivacyNote.module.css'

/**
 * Revision step 1b: the Student's short privacy note (NPC Advisory 2024-03: a child's
 * own notice, in plain words, shown when it applies). The button is "I understand"
 * (assent): the parent gives the consent on the paper form. Ollie shows the note but
 * never asks the Student to share more (no nudge to turn on Show my name).
 * again: opened from the Lobby's Settings (Privacy), "Got it!" just closes it.
 */
export function PrivacyNote({ again = false, onDone }: { again?: boolean; onDone: () => void }) {
  const phone = usePhoneSideways()
  const okRef = useRef<HTMLButtonElement>(null)
  useEffect(() => okRef.current?.focus({ preventScroll: true }), [])

  return (
    <div className={`${styles.veil} ${phone ? styles.phone : ''}`}>
      <div className={styles.wrap}>
        <img src={characterArt.ollie} alt="" className={styles.ollie} />
        <section className={styles.card} role="dialog" aria-modal="true" aria-labelledby="privacy-note-title">
          <span className={styles.tab}>{again ? 'Privacy' : 'Before we play!'}</span>
          <h2 id="privacy-note-title" className={styles.title}>
            Who sees your info?
          </h2>
          <ul className={styles.rows}>
            {PRIVACY_ROWS.map((r) => (
              <li key={r.bold} className={styles.rowItem}>
                <span className={`${styles.emoji} ${styles[r.tone]}`} aria-hidden="true">
                  {r.emoji}
                </span>
                <span>
                  {r.lead}
                  <b>{r.bold}</b>
                  {r.rest}
                </span>
              </li>
            ))}
          </ul>
          <div className={styles.foot}>
            <span className={styles.ask}>Not sure? Ask your Teacher or your parents.</span>
            <button ref={okRef} type="button" className={styles.ok} onClick={onDone}>
              {again ? 'Got it!' : 'I understand!'}
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
