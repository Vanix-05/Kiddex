import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { StudentFlow } from '../NewStudent/StudentFlow'
import { characterArt, companionArt } from '../../../assets/art'
import { paths } from '../../../routes/paths'
import { LoginCard } from '../LoginCard'
import styles from './steps.module.css'

/**
 * Step 1 (/): Students first. The card has one big "Let's play!" button
 * (opens the Student popup). Teachers use the small link under it.
 */
export function WelcomeStep() {
  // "Let's play!" opens a popup over this screen (the URL stays the same).
  const [studentOpen, setStudentOpen] = useState(false)
  const studentRef = useRef<HTMLButtonElement>(null)
  const closeStudent = () => {
    setStudentOpen(false)
    studentRef.current?.focus() // back to where the keyboard user was
  }

  return (
    <LoginCard title="Welcome!" className={styles.welcomeCard} titleMarks="chevrons">
      <button
        ref={studentRef}
        type="button"
        className={`${styles.roleButton} ${styles.student} ${styles.playButton}`}
        aria-haspopup="dialog"
        onClick={() => setStudentOpen(true)}
      >
        <span className={`${styles.roleIcon} ${styles.playIcon}`} aria-hidden="true">
          <img src={companionArt.fox} alt="" draggable={false} />
        </span>
        <span className={styles.playTitle}>Let’s play!</span>
        <span className={styles.goArrow} aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </span>
      </button>
      {studentOpen && <StudentFlow onClose={closeStudent} />}

      <Link to={paths.teacher.login} className={styles.teacherLink}>
        <span className={styles.teacherFace} aria-hidden="true">
          <img src={characterArt.ollie} alt="" draggable={false} />
        </span>
        Teacher? Log in here <span aria-hidden="true">→</span>
      </Link>
    </LoginCard>
  )
}
