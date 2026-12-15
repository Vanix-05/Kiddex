import { ArrowLeft, Check, LogOut, ShieldCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { authApi } from '../teacher/api/authApi'
import { ApiError, errorMessage } from '../teacher/api/client'
import { TERMS_FULL, TERMS_POINTS } from './termsText'
import styles from './TermsGate.module.css'

/**
 * Revision step 1b: the Teacher's "Before you start" card, over the planner, on the
 * first login and again when the terms version changes. "I agree" stays off until the
 * box is ticked; the server saves the version and the time (RA 10173 Sec. 3(b), NPC
 * Circular 2023-04). Log out is the only other way out. Never shown in Admin mode.
 */
export function TermsGate({
  version,
  phone,
  onAgreed,
  onLogOut,
}: {
  version: number
  phone: boolean
  onAgreed: () => void
  onLogOut: () => void
}) {
  const [full, setFull] = useState(false)
  const [ticked, setTicked] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const cardRef = useRef<HTMLElement>(null)

  // Focus starts in the card (the planner under it is inert).
  useEffect(() => cardRef.current?.focus({ preventScroll: true }), [full])

  const agree = async () => {
    if (!ticked || saving) return
    setSaving(true)
    setError(null)
    try {
      await authApi.acceptTerms(version)
      onAgreed()
    } catch (e) {
      setError(e instanceof ApiError && e.code === 'TERMS_CHANGED' ? e.message : errorMessage(e))
      setSaving(false)
    }
  }

  return (
    <div className={styles.veil}>
      <section
        ref={cardRef}
        tabIndex={-1}
        className={`${styles.card} ${phone ? styles.phone : ''} ${full ? styles.fullCard : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="terms-title"
      >
        <header className={styles.head}>
          {full ? (
            <button type="button" className={styles.back} onClick={() => setFull(false)}>
              <ArrowLeft size={20} strokeWidth={2.6} aria-hidden="true" /> Back
            </button>
          ) : (
            <span className={styles.ring} aria-hidden="true">
              <ShieldCheck size={phone ? 26 : 34} strokeWidth={2.2} />
            </span>
          )}
          <div>
            <h2 id="terms-title" className={styles.title}>
              {full ? 'Terms and Privacy Notice' : 'Before you start'}
            </h2>
            <p className={styles.sub}>{full ? `Version ${version}` : 'How KIDDEX keeps your class’s information safe.'}</p>
          </div>
        </header>

        {full ? (
          <div className={styles.fullText}>
            {TERMS_FULL.map((s) => (
              <div key={s.heading} className={styles.fullBlock}>
                <h3>{s.heading}</h3>
                {s.paragraphs.map((t) => (
                  <p key={t}>{t}</p>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <ul className={styles.points}>
            {TERMS_POINTS.map(({ icon: Icon, tone, title, text }) => (
              <li key={title} className={styles.point}>
                <span className={`${styles.icon} ${styles[tone]}`} aria-hidden="true">
                  <Icon size={phone ? 18 : 22} strokeWidth={2.3} />
                </span>
                <span>
                  <b>{title}</b>
                  <span className={styles.pointText}>{text}</span>
                </span>
              </li>
            ))}
          </ul>
        )}

        <footer className={styles.foot}>
          {!full && (
            <button type="button" className={styles.readFull} onClick={() => setFull(true)}>
              Read the full terms and privacy notice
            </button>
          )}
          <label className={styles.tick}>
            <input type="checkbox" checked={ticked} onChange={(e) => setTicked(e.target.checked)} />
            <span className={styles.box} aria-hidden="true">
              {ticked && <Check size={18} strokeWidth={3.4} />}
            </span>
            I have read and agree to the KIDDEX Terms and Privacy Notice.
          </label>
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <div className={styles.row}>
            <button type="button" className={styles.logout} onClick={onLogOut}>
              <LogOut size={18} strokeWidth={2.4} aria-hidden="true" /> Log out
            </button>
            <button type="button" className={styles.agree} disabled={!ticked || saving} onClick={agree}>
              {saving ? 'Saving…' : 'I agree'}
            </button>
          </div>
        </footer>
      </section>
    </div>
  )
}
